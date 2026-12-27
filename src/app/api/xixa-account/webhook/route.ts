// src/app/api/xixa-account/webhook/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { sendWebPushAction } from "@/app/actions/notifications";
import { calculateXixapayFee } from "@/lib/payments/xixapayFees";

// ─── Types ────────────────────────────────────────────────────────────────────
interface VirtualAccount {
  reseller_id?: string;
  customer_id?: string;
  account_number: string;
  account_name: string;
  customer_email: string;
  customer_name: string;
  bank_name?: string;
}

interface XixaPayPayload {
  transaction_id: string;
  amount_paid: string;
  settlement_amount?: string;
  settlement_fee?: string;
  receiver: {
    account_number: string;
    name: string;
    bank: string;
  };
  customer?: {
    name: string;
    email: string;
  };
  sender: {
    name: string;
    bank: string;
    account_number: string;
  };
  timestamp: string;
  notification_status: string;
  transaction_status: string;
}

interface AppConfig {
  name: string;
  txPrefix: string;
  supabase: SupabaseClient;
  walletTable: string;
  walletUserColumn: string;
}

interface AppConfigSpec {
  name: string;
  txPrefix: string;
  urlEnv: string;
  keyEnv: string;
  walletTable: string;
  walletUserColumn: string;
}

const SATELLITE_APP_SPECS: AppConfigSpec[] = [
  {
    name: "App2 (Bimbo)",
    txPrefix: "BB_",
    urlEnv: "APP2_SUPABASE_URL",
    keyEnv: "APP2_SUPABASE_SECRET_KEY",
    walletTable: "wallets",
    walletUserColumn: "user_id",
  },
  {
    name: "App3 (Alheri)",
    txPrefix: "AA_",
    urlEnv: "APP3_SUPABASE_URL",
    keyEnv: "APP3_SUPABASE_SECRET_KEY",
    walletTable: "wallets",
    walletUserColumn: "user_id",
  },
];

/**
 * Satellite app clients, created on first use rather than at module load.
 *
 * These were module-level createClient() calls, which meant `next build` threw
 * "supabaseUrl is required" while collecting page data on any machine without
 * the APP2/APP3 secrets - a build that needs runtime credentials is a build
 * that fails in CI.
 *
 * An app whose secrets are absent is skipped with a warning rather than
 * throwing, so a deployment that only configures one satellite still processes
 * that one instead of failing every webhook.
 */
function satelliteApps(): AppConfig[] {
  const configured: AppConfig[] = [];

  for (const spec of SATELLITE_APP_SPECS) {
    const url = process.env[spec.urlEnv];
    const key = process.env[spec.keyEnv];
    if (!url || !key) {
      console.warn(
        `[xixa-webhook] ${spec.name} skipped: ${spec.urlEnv} / ${spec.keyEnv} not set`,
      );
      continue;
    }
    configured.push({
      name: spec.name,
      txPrefix: spec.txPrefix,
      supabase: createClient(url, key),
      walletTable: spec.walletTable,
      walletUserColumn: spec.walletUserColumn,
    });
  }

  return configured;
}

// ─── Fee calculation ──────────────────────────────────────────────────────────
function calculateFees(grossAmount: number): number {
  if (grossAmount >= 1 && grossAmount <= 9) return 0.2;
  if (grossAmount >= 10 && grossAmount <= 49) return 3;
  if (grossAmount >= 50 && grossAmount <= 99) return 5;
  if (grossAmount >= 100 && grossAmount <= 299) return 10;
  if (grossAmount >= 300 && grossAmount <= 499) return 20;
  if (grossAmount >= 500 && grossAmount <= 999) return 50;
  if (grossAmount >= 1000 && grossAmount <= 1499) return 70;
  if (grossAmount >= 1500 && grossAmount <= 4999) return 100;
  if (grossAmount >= 5000 && grossAmount <= 8999) return 150;
  const steps = Math.floor((grossAmount - 9000) / 4000);
  return 200 + steps * 50;
}

function calculateNetAmount(gross: number): number {
  return gross - calculateFees(gross);
}

/**
 * `public.wallet` is keyed by the email text, and two writers disagree about
 * it: the app creates the row from the auth email (lower-case), while this
 * handler used profiles.email, which keeps the casing typed at signup. A
 * mixed-case profile matched no row, so a transfer that had already settled at
 * Xixapay was answered with 404 "Wallet not found" and never credited.
 *
 * Try the lower-cased address first (the canonical key), then the profile's
 * own casing, and create the row for accounts that have neither.
 */
async function resolveWalletForEmail(
  db: SupabaseClient,
  email: string,
): Promise<{ user_email: string; balance: string } | null> {
  const candidates = [email.toLowerCase(), email].filter(
    (candidate, index, all) => all.indexOf(candidate) === index,
  );

  for (const candidate of candidates) {
    const { data, error } = await db
      .from("wallet")
      .select("user_email, balance")
      .eq("user_email", candidate)
      .maybeSingle();

    if (error) {
      console.error("Wallet lookup failed for:", candidate, error);
      return null;
    }

    if (data) return data;
  }

  const canonicalEmail = email.toLowerCase();
  const { data: created, error: createError } = await db
    .from("wallet")
    .insert({ user_email: canonicalEmail, balance: 0 })
    .select("user_email, balance")
    .single();

  if (createError) {
    console.error("Wallet creation failed for:", canonicalEmail, createError);
    return null;
  }

  return created;
}

// ==============================================================================
// RESELLER STORE PROCESSOR
// ==============================================================================

async function processForResellerStore(
  supabase: SupabaseClient,
  payload: XixaPayPayload,
): Promise<NextResponse | null> {
  const {
    transaction_id,
    amount_paid,
    settlement_amount,
    settlement_fee,
    receiver,
    customer,
    sender,
    timestamp,
  } = payload;
  const reference = `EDGE_${transaction_id}`;

  // 1. Check reseller_virtual_accounts
  const { data: resellerAccount } = await supabase
    .from("reseller_virtual_accounts")
    .select("*")
    .eq("account_number", receiver.account_number)
    .eq("status", "active")
    .single();

  if (resellerAccount) {
    console.log(
      "[Reseller Store] Found in reseller_virtual_accounts:",
      resellerAccount.account_number,
    );
    return processResellerDeposit(
      supabase,
      payload,
      resellerAccount,
      "reseller",
      reference,
    );
  }

  // 2. Check reseller_customer_virtual_accounts
  const { data: customerAccount } = await supabase
    .from("reseller_customer_virtual_accounts")
    .select("*")
    .eq("account_number", receiver.account_number)
    .eq("status", "active")
    .single();

  if (customerAccount) {
    console.log(
      "[Reseller Store] Found in reseller_customer_virtual_accounts:",
      customerAccount.account_number,
    );
    return processResellerDeposit(
      supabase,
      payload,
      customerAccount,
      "customer",
      reference,
    );
  }

  return null; // Not found in reseller tables
}

async function processResellerDeposit(
  supabase: SupabaseClient,
  payload: XixaPayPayload,
  account: VirtualAccount,
  accountType: "reseller" | "customer",
  reference: string,
): Promise<NextResponse> {
  const {
    transaction_id,
    amount_paid,
    settlement_amount,
    settlement_fee,
    receiver,
    customer,
    sender,
    timestamp,
  } = payload;

  // Duplicate check
  const { data: existingTx } = await supabase
    .from("reseller_transactions")
    .select("id")
    .eq("reference", reference)
    .single();

  if (existingTx) {
    console.log("[Reseller Store] Already processed:", transaction_id);
    return NextResponse.json({ message: "Already processed" });
  }

  // Calculate amounts
  const grossAmount = parseFloat(amount_paid);
  const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
  const xixaFee = grossAmount - xixaSettlementAmount;
  const platformFees = calculateFees(grossAmount);
  const finalNetAmount = calculateNetAmount(grossAmount);

  console.log("[Reseller Store] Fee breakdown:", {
    accountType,
    gross: grossAmount,
    xixa_fee: xixaFee,
    platform_fees: platformFees,
    final_net: finalNetAmount,
  });

  if (accountType === "reseller") {
    // ================================================================
    // RESELLER DEPOSIT
    // ================================================================

    // Get wallet
    const { data: wallet, error: walletError } = await supabase
      .from("reseller_wallets")
      .select("id, balance")
      .eq("reseller_id", account.reseller_id)
      .single();

    let currentBalance = 0;

    if (walletError || !wallet) {
      // Create wallet if it doesn't exist
      console.log("[Reseller Store] Creating new reseller wallet");
      await supabase.from("reseller_wallets").insert({
        reseller_id: account.reseller_id,
        balance: finalNetAmount,
        total_sales: 0,
        total_profit: 0,
      });
    } else {
      currentBalance = parseFloat(wallet.balance || "0");
      const newBalance = currentBalance + finalNetAmount;

      await supabase
        .from("reseller_wallets")
        .update({ balance: newBalance, updated_at: new Date().toISOString() })
        .eq("reseller_id", account.reseller_id);
    }

    const newBalance = currentBalance + finalNetAmount;

    // Record transaction
    const { error: txError } = await supabase
      .from("reseller_transactions")
      .insert({
        reseller_id: account.reseller_id,
        amount: finalNetAmount,
        type: "deposit",
        status: "completed",
        reference,
        metadata: {
          payment_method: "bank_transfer",
          bank_name: sender.bank,
          account_number: sender.account_number,
          sender_name: sender.name,
          receiver_account: receiver.account_number,
          receiver_bank: receiver.bank,
          gross_amount: grossAmount,
          platform_fees: platformFees,
          xixa_fee: xixaFee,
          final_net: finalNetAmount,
          previous_balance: currentBalance,
          new_balance: newBalance,
          customer_name: customer?.name,
          customer_email: customer?.email,
          timestamp,
          provider: "xixapay",
          verified_by: "reseller-webhook",
        },
      });

    if (txError) {
      console.error("[Reseller Store] Failed to record transaction:", txError);
    }

    // Notification
    const { error: notifError } = await supabase
      .from("reseller_notifications")
      .insert({
        reseller_id: account.reseller_id,
        notification_type: "deposit",
        message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
        is_read: false,
        metadata: {
          transaction_id: reference,
          amount: finalNetAmount,
          fee_charged: platformFees,
          sender: sender.name,
          bank: sender.bank,
        },
      });

    if (notifError) {
      console.error(
        "[Reseller Store] Failed to create notification:",
        notifError,
      );
    }

    console.log("[Reseller Store] Reseller wallet funded:", {
      reseller_id: account.reseller_id,
      final_net: finalNetAmount,
      new_balance: newBalance,
    });
  } else {
    // ================================================================
    // CUSTOMER DEPOSIT
    // ================================================================

    // Get wallet
    const { data: wallet, error: walletError } = await supabase
      .from("reseller_customer_wallets")
      .select("id, balance")
      .eq("reseller_id", account.reseller_id)
      .eq("customer_id", account.customer_id)
      .single();

    let currentBalance = 0;

    if (walletError || !wallet) {
      // Create wallet if it doesn't exist
      console.log("[Reseller Store] Creating new customer wallet");
      await supabase.from("reseller_customer_wallets").insert({
        reseller_id: account.reseller_id,
        customer_id: account.customer_id,
        balance: finalNetAmount,
        total_spent: 0,
      });
    } else {
      currentBalance = parseFloat(wallet.balance || "0");
      const newBalance = currentBalance + finalNetAmount;

      await supabase
        .from("reseller_customer_wallets")
        .update({ balance: newBalance, updated_at: new Date().toISOString() })
        .eq("id", wallet.id);
    }

    const newBalance = currentBalance + finalNetAmount;

    // Record order as deposit
    // ✅ RECORD CUSTOMER TRANSACTION
    const { error: txError } = await supabase
      .from("reseller_customer_transactions")
      .insert({
        reseller_id: account.reseller_id,
        customer_id: account.customer_id,
        type: "deposit",
        amount: grossAmount, // Original amount before fees
        fee: platformFees, // Total fees charged
        net_amount: finalNetAmount, // Amount actually credited
        previous_balance: currentBalance,
        new_balance: newBalance,
        reference: `DEP_${transaction_id}`,
        status: "completed",
        description: "Wallet funding",
        metadata: {
          payment_method: "bank_transfer",
          bank_name: sender.bank,
          account_number: sender.account_number,
          sender_name: sender.name,
          receiver_account: receiver.account_number,
          receiver_bank: receiver.bank,
          gross_amount: grossAmount,
          platform_fees: platformFees,
          xixa_fee: xixaFee,
          xixa_settlement_amount: xixaSettlementAmount,
          customer_email: account.customer_email,
          customer_name: account.customer_name,
          timestamp,
          provider: "xixapay",
          verified_by: "reseller-webhook",
        },
      });

    if (txError) {
      console.error(
        "[Reseller Store] Failed to record customer transaction:",
        txError,
      );
    }

    // Notification
    const { error: notifError } = await supabase
      .from("reseller_customer_notifications")
      .insert({
        reseller_id: account.reseller_id,
        customer_id: account.customer_id,
        notification_type: "deposit",
        message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
        is_read: false,
        metadata: {
          transaction_id: `DEP_${transaction_id}`,
          amount: finalNetAmount,
          fee_charged: platformFees,
          sender: sender.name,
          bank: sender.bank,
        },
      });

    if (notifError) {
      console.error(
        "[Reseller Store] Failed to create notification:",
        notifError,
      );
    }

    console.log("[Reseller Store] Customer wallet funded:", {
      customer_id: account.customer_id,
      reseller_id: account.reseller_id,
      gross: grossAmount,
      fees: platformFees,
      final_net: finalNetAmount,
      new_balance: newBalance,
    });
  }

  return NextResponse.json({
    message: `Processed ${accountType} deposit`,
    transaction_id,
  });
}

// ─── Country-code (global_*) reseller deposit processor ──────────────────────
// The `[countryCode]` app keeps its reseller virtual accounts in
// `global_virtual_accounts`, not the legacy `reseller_virtual_accounts`
// the branch above reads. Without this, a transfer into any reseller's
// persistent account matched nothing, fell through to the satellite
// apps, and was answered with a 404 — the money reached the Xixapay
// wallet and the ledger, but never the reseller's balance.
async function processForGlobalReseller(
  payload: XixaPayPayload,
): Promise<NextResponse | null> {
  const { transaction_id, amount_paid, receiver, customer, sender } = payload;
  const reference = `EDGE_${transaction_id}`;
  const admin = createAdminClient();

  const { data: account, error: accountError } = await admin
    .from("global_virtual_accounts")
    .select("reseller_id, account_number")
    .eq("account_number", receiver.account_number)
    .eq("status", "active")
    .maybeSingle();

  if (accountError || !account) return null;

  // Xixapay retries; a row already recorded for this reference means the
  // balance was credited on a previous delivery and must not move again.
  const { data: existing } = await admin
    .from("global_transactions")
    .select("id")
    .eq("reference", reference)
    .maybeSingle();

  if (existing) {
    console.log("[Global Reseller] Already processed:", reference);
    return NextResponse.json({ message: "Already processed" });
  }

  const grossAmount = parseFloat(amount_paid);
  const platformFees = calculateFees(grossAmount);
  const finalNetAmount = grossAmount - platformFees;

  const { data: wallet, error: walletError } = await admin
    .from("global_wallets")
    .select("id, balance")
    .eq("reseller_id", account.reseller_id)
    .maybeSingle();

  if (walletError) {
    console.error("[Global Reseller] Wallet lookup failed:", walletError);
    return NextResponse.json({ error: "Wallet lookup failed" }, { status: 500 });
  }

  const currentBalance = parseFloat(wallet?.balance ?? "0");
  const newBalance = currentBalance + finalNetAmount;

  if (wallet) {
    const { error: balanceError } = await admin
      .from("global_wallets")
      .update({ balance: newBalance, updated_at: new Date().toISOString() })
      .eq("id", wallet.id);

    if (balanceError) {
      console.error("[Global Reseller] Balance update failed:", balanceError);
      return NextResponse.json(
        { error: "Balance update failed" },
        { status: 500 },
      );
    }
  } else {
    const { error: insertError } = await admin
      .from("global_wallets")
      .insert({
        reseller_id: account.reseller_id,
        balance: finalNetAmount,
        currency: "NGN",
      });

    if (insertError) {
      console.error("[Global Reseller] Wallet creation failed:", insertError);
      return NextResponse.json(
        { error: "Wallet creation failed" },
        { status: 500 },
      );
    }
  }

  const { error: txError } = await admin.from("global_transactions").insert({
    reseller_id: account.reseller_id,
    wallet_id: wallet?.id ?? null,
    type: "credit",
    amount: finalNetAmount,
    description: "Wallet funding",
    status: "completed",
    reference,
    payment_gateway: "xixapay",
    metadata: {
      source: "virtual_account",
      gateway: "xixapay",
      currency: "NGN",
      gross_amount: grossAmount,
      platform_fee: platformFees,
      provider_reference: transaction_id,
      sender: sender ? { name: sender.name, bank: sender.bank } : undefined,
      customer: customer
        ? { name: customer.name, email: customer.email }
        : undefined,
      receiver_account: receiver.account_number,
      previous_balance: currentBalance,
      new_balance: newBalance,
    },
  });

  if (txError) {
    console.error("[Global Reseller] Transaction insert failed:", txError);
    return NextResponse.json(
      { error: "Failed to record transaction" },
      { status: 500 },
    );
  }

  const { error: notifError } = await admin
    .from("global_notifications")
    .insert({
      reseller_id: account.reseller_id,
      notification_type: "deposit",
      message: `₦${finalNetAmount.toLocaleString("en-NG", {
        minimumFractionDigits: 2,
      })} has been added to your wallet from ${sender?.bank ?? "your bank"} (after ₦${platformFees.toLocaleString()} fee)`,
      metadata: {
        amount: finalNetAmount,
        fee_charged: platformFees,
        reference,
      },
    });

  if (notifError) {
    console.error("[Global Reseller] Notification failed:", notifError);
  }

  console.log("[Global Reseller] Wallet funded:", {
    reseller_id: account.reseller_id,
    gross: grossAmount,
    fees: platformFees,
    net: finalNetAmount,
    new_balance: newBalance,
  });

  return NextResponse.json({
    message: "Processed global reseller deposit",
    transaction_id,
  });
}

// ─── Country-code (global_*) customer deposit processor ──────────────────────
// Customers of a `[countryCode]` store get their own persistent virtual
// account in `global_customer_virtual_accounts` and their own balance in
// `global_customer_wallets`. Nothing above reads those tables: the legacy
// branch looks at `reseller_customer_virtual_accounts`, and
// `processForGlobalReseller` only matches the reseller's own
// `global_virtual_accounts`. Deposits into a customer account therefore fell
// through every branch to the satellite apps and were answered with a 404 —
// the money landed in the Xixapay wallet and the ledger but never in the
// customer's balance.
async function processForGlobalCustomer(
  payload: XixaPayPayload,
): Promise<NextResponse | null> {
  const { transaction_id, amount_paid, receiver, customer, sender } = payload;
  const reference = `EDGE_${transaction_id}`;
  const admin = createAdminClient();

  const { data: account, error: accountError } = await admin
    .from("global_customer_virtual_accounts")
    .select("reseller_id, customer_id, account_number")
    .eq("account_number", receiver.account_number)
    .eq("status", "active")
    .maybeSingle();

  if (accountError || !account) return null;

  // Xixapay retries. Unlike the reseller path there is no pending row to
  // update, so this reference is the only guard against double-crediting.
  const { data: existing } = await admin
    .from("global_customer_transactions")
    .select("id")
    .eq("reference", reference)
    .maybeSingle();

  if (existing) {
    console.log("[Global Customer] Already processed:", reference);
    return NextResponse.json({ message: "Already processed" });
  }

  const grossAmount = parseFloat(amount_paid);
  if (Number.isNaN(grossAmount)) {
    console.error("[Global Customer] Unparseable amount:", amount_paid);
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }
  const platformFee = calculateXixapayFee(grossAmount);
  const finalNetAmount = grossAmount - platformFee;

  const { data: wallet, error: walletError } = await admin
    .from("global_customer_wallets")
    .select("id, balance")
    .eq("reseller_id", account.reseller_id)
    .eq("customer_id", account.customer_id)
    .maybeSingle();

  if (walletError) {
    console.error("[Global Customer] Wallet lookup failed:", walletError);
    return NextResponse.json(
      { error: "Wallet lookup failed" },
      { status: 500 },
    );
  }

  const previousBalance = parseFloat(wallet?.balance ?? "0");
  const newBalance = previousBalance + finalNetAmount;

  if (wallet) {
    const { error: balanceError } = await admin
      .from("global_customer_wallets")
      .update({ balance: newBalance, updated_at: new Date().toISOString() })
      .eq("id", wallet.id);

    if (balanceError) {
      console.error("[Global Customer] Balance update failed:", balanceError);
      return NextResponse.json(
        { error: "Balance update failed" },
        { status: 500 },
      );
    }
  } else {
    const { error: insertError } = await admin
      .from("global_customer_wallets")
      .insert({
        reseller_id: account.reseller_id,
        customer_id: account.customer_id,
        balance: finalNetAmount,
        currency: "NGN",
        total_spent: 0,
        status: "active",
      });

    if (insertError) {
      console.error("[Global Customer] Wallet creation failed:", insertError);
      return NextResponse.json(
        { error: "Wallet creation failed" },
        { status: 500 },
      );
    }
  }

  // Customers never receive the reseller first-deposit bonus — that is
  // reseller-only by product decision, so no bonus RPC is called here.
  const { data: insertedTx, error: txError } = await admin
    .from("global_customer_transactions")
    .insert({
      reseller_id: account.reseller_id,
      customer_id: account.customer_id,
      type: "deposit",
      amount: grossAmount,
      fee: platformFee,
      net_amount: finalNetAmount,
      previous_balance: previousBalance,
      new_balance: newBalance,
      reference,
      status: "completed",
      payment_gateway: "xixapay",
      description: "Wallet funding",
      metadata: {
        source: "virtual_account",
        gross_amount: grossAmount,
        platform_fee: platformFee,
        provider_reference: transaction_id,
        sender: sender
          ? {
              name: sender.name,
              bank: sender.bank,
              account_number: sender.account_number,
            }
          : undefined,
        receiver_account: receiver.account_number,
        receiver_bank: receiver.bank,
        customer_name: customer?.name,
        customer_email: customer?.email,
        provider: "xixapay",
        verified_by: "xixapay-webhook",
      },
    })
    .select("id")
    .single();

  if (txError) {
    console.error("[Global Customer] Transaction insert failed:", txError);
    return NextResponse.json(
      { error: "Failed to record transaction" },
      { status: 500 },
    );
  }

  // The reseller holds their customers' money, so this deposit also lands in
  // the store balance and is written to the reseller ledger against the
  // customer's name. Keyed by the customer transaction id, so a retried
  // webhook cannot double credit. Logged loudly but not fatal - the customer
  // is already credited, and the mirror can be re-run.
  if (insertedTx?.id) {
    const { data: mirror, error: mirrorError } = await admin.rpc(
      "credit_reseller_for_customer_deposit",
      {
        p_reseller_id: account.reseller_id,
        p_customer_tx_id: insertedTx.id,
        p_amount: finalNetAmount,
      },
    );

    if (mirrorError) {
      console.error(
        "[Global Customer] CRITICAL: deposit mirror to reseller balance failed:",
        { reference, resellerId: account.reseller_id, finalNetAmount, mirrorError },
      );
    } else if (mirror?.success === false) {
      console.error("[Global Customer] CRITICAL: deposit mirror refused:", {
        reference,
        resellerId: account.reseller_id,
        finalNetAmount,
        mirror,
      });
    }
  }

  const { error: notifError } = await admin
    .from("global_customer_notifications")
    .insert({
      reseller_id: account.reseller_id,
      customer_id: account.customer_id,
      notification_type: "deposit",
      message: `₦${finalNetAmount.toLocaleString("en-NG", {
        minimumFractionDigits: 2,
      })} has been added to your wallet from ${sender?.bank ?? "your bank"} (after ₦${platformFee.toLocaleString()} fee)`,
      is_read: false,
      metadata: {
        amount: finalNetAmount,
        fee_charged: platformFee,
        reference,
      },
    });

  if (notifError) {
    console.error("[Global Customer] Notification failed:", notifError);
  }

  console.log("[Global Customer] Wallet funded:", {
    reseller_id: account.reseller_id,
    customer_id: account.customer_id,
    gross: grossAmount,
    fee: platformFee,
    net: finalNetAmount,
    new_balance: newBalance,
  });

  return NextResponse.json({
    message: "Processed global customer deposit",
    transaction_id,
  });
}

// ─── Generic satellite app processor ─────────────────────────────────────────
async function processForSatelliteApp(
  app: AppConfig,
  payload: XixaPayPayload,
): Promise<NextResponse | null> {
  const {
    transaction_id,
    amount_paid,
    settlement_amount,
    settlement_fee,
    receiver,
    customer,
    sender,
    timestamp,
  } = payload;
  const db = app.supabase;

  const { data: virtualAccount, error: accountError } = await db
    .from("virtual_accounts")
    .select("user_id, account_number, account_name, bank_name")
    .eq("account_number", receiver.account_number)
    .eq("account_name", receiver.name)
    .single();

  if (accountError || !virtualAccount) {
    console.log(`[${app.name}] Account not found: ${receiver.account_number}`);
    return null;
  }

  console.log(`[${app.name}] Account found! Processing...`);

  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("email")
    .eq("id", virtualAccount.user_id)
    .single();

  if (profileError || !profile) {
    console.error(
      `[${app.name}] Profile not found for user:`,
      virtualAccount.user_id,
    );
    return NextResponse.json(
      { error: `[${app.name}] User not found` },
      { status: 404 },
    );
  }

  const reference = `${app.txPrefix}${transaction_id}`;
  const { data: existingTx } = await db
    .from("transactions")
    .select("id")
    .eq("reference", reference)
    .single();

  if (existingTx) {
    console.log(`[${app.name}] Already processed:`, transaction_id);
    return NextResponse.json({ message: "Already processed" });
  }

  const walletLookupValue =
    app.walletUserColumn === "user_email"
      ? profile.email
      : virtualAccount.user_id;

  const { data: wallet, error: walletError } = await db
    .from(app.walletTable)
    .select("id, balance")
    .eq(app.walletUserColumn, walletLookupValue)
    .single();

  if (walletError || !wallet) {
    console.error(`[${app.name}] Wallet not found for:`, walletLookupValue);
    return NextResponse.json(
      { error: `[${app.name}] Wallet not found` },
      { status: 404 },
    );
  }

  const grossAmount = parseFloat(amount_paid);
  const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
  const xixaFee = grossAmount - xixaSettlementAmount;
  const platformFees = calculateFees(grossAmount);
  const finalNetAmount = calculateNetAmount(grossAmount);
  const currentBalance = parseFloat(wallet.balance || "0");
  const newBalance = currentBalance + finalNetAmount;

  console.log(`[${app.name}] Fee breakdown:`, {
    gross: grossAmount,
    xixa_fee: xixaFee,
    platform_fees: platformFees,
    final_net: finalNetAmount,
    new_balance: newBalance,
  });

  const { error: updateError } = await db
    .from(app.walletTable)
    .update({
      balance: newBalance.toString(),
      updated_at: new Date().toISOString(),
    })
    .eq(app.walletUserColumn, walletLookupValue);

  if (updateError) {
    console.error(`[${app.name}] Failed to update wallet:`, updateError);
    return NextResponse.json(
      { error: `[${app.name}] Failed to update wallet` },
      { status: 500 },
    );
  }

  const { error: txError } = await db.from("transactions").insert({
    user_id: virtualAccount.user_id,
    type: "deposit",
    service: "Wallet Funding",
    network: receiver.bank || "Bank Transfer",
    amount: finalNetAmount.toString(),
    previous_balance: currentBalance.toString(),
    new_balance: newBalance.toString(),
    status: "completed",
    reference,
    description: `Wallet funded via ${receiver.bank}`,
    provider_reference: transaction_id,
    provider_response: {
      payment_method: "bank_transfer",
      bank_name: sender.bank,
      account_number: sender.account_number,
      sender_name: sender.name,
      receiver_account: receiver.account_number,
      receiver_bank: receiver.bank,
      xixa_settlement_fee: settlement_fee,
      xixa_raw_amount: amount_paid,
      platform_fees: platformFees,
      xixa_fee_absorbed: xixaFee,
      gross_after_xixa: xixaSettlementAmount,
      customer_name: customer?.name,
      customer_email: customer?.email,
      timestamp,
      original_reference: transaction_id,
      provider: "xixapay",
      verified_by: `${app.name}-webhook-forward`,
      channel: "bank_transfer",
    },
    completed_at: new Date().toISOString(),
  });

  if (txError) {
    console.error(`[${app.name}] Failed to record transaction:`, txError);
  }

  await db.from("notifications").insert({
    user_id: virtualAccount.user_id,
    notification_type: "deposit",
    message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
    is_read: false,
    metadata: {
      transaction_id: reference,
      amount: finalNetAmount,
      fee_charged: platformFees,
      sender: sender.name,
      bank: sender.bank,
    },
  });

  console.log(`[${app.name}] Processed successfully:`, {
    user: profile.email,
    final_net: finalNetAmount,
    new_balance: newBalance,
  });

  return NextResponse.json({
    message: `Processed by ${app.name}`,
    transaction_id,
  });
}

// ==============================================================================
// MAIN WEBHOOK HANDLER
// ==============================================================================

// ==============================================================================
// MAIN WEBHOOK HANDLER
// ==============================================================================

export async function POST(req: NextRequest) {
  try {
    // 1. Raw body + signature
    const rawBody = await req.text();
    const signature = req.headers.get("xixapay");

    if (!signature) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    // 2. Verify signature
    const calculatedSignature = crypto
      .createHmac("sha256", process.env.XIXAPAY_SECRET_KEY!)
      .update(rawBody)
      .digest("hex");

    if (calculatedSignature !== signature) {
      console.error("Invalid webhook signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // 3. Parse payload
    const payload: XixaPayPayload = JSON.parse(rawBody);
    console.log("Webhook received:", {
      status: payload.notification_status,
      transaction_id: payload.transaction_id,
      amount: payload.amount_paid,
      receiver_account: payload.receiver?.account_number,
    });

    // 4. Only process successful payments
    if (
      payload.notification_status !== "payment_successful" ||
      payload.transaction_status !== "success"
    ) {
      return NextResponse.json({ message: "Ignored" });
    }

    const supabase = await createServerClient();

    // ── STEP 4.5: Record toward the central Xixapay wallet ledger ────────────
    // Runs once per successful payment, independent of which downstream app
    // (reseller/customer, App1, satellite apps) ends up claiming it below.
    // This is what auto-sweep-xixapay reads, since Xixapay has no balance API.
    // NOTE: recording the NET amount (after platform fees) per instruction —
    // this means accumulated platform fees stay in the Xixapay wallet and are
    // NOT captured by auto-sweep. Handle that fee revenue via a separate,
    // manual withdrawal if needed.
    try {
      // Was createClient(process.env.SUPABASE_URL, ..._SERVICE_ROLE_KEY) — those
      // non-prefixed names are not set on Vercel, so createClient threw
      // "supabaseUrl is required" and every successful payment silently skipped
      // the ledger write. createAdminClient() reads the NEXT_PUBLIC_ names.
      const ledgerAdmin = createAdminClient();

      const ledgerGrossAmount = parseFloat(payload.amount_paid);
      const ledgerNetAmount = calculateNetAmount(ledgerGrossAmount);

      const { error: ledgerError } = await ledgerAdmin
        .from("xixapay_wallet_ledger")
        .upsert(
          {
            transaction_id: payload.transaction_id,
            type: "deposit",
            amount: ledgerNetAmount,
            raw_payload: payload,
          },
          { onConflict: "transaction_id", ignoreDuplicates: true },
        );

      if (ledgerError) {
        console.error(
          "Failed to record xixapay_wallet_ledger entry:",
          ledgerError,
        );
      }
    } catch (ledgerErr) {
      console.error(
        "Unexpected error recording xixapay_wallet_ledger entry:",
        ledgerErr,
      );
    }

    // ── STEP 5: Try reseller store tables FIRST ───────────────────────────────
    const resellerResult = await processForResellerStore(supabase, payload);
    if (resellerResult !== null) {
      return resellerResult;
    }

    // ── STEP 5.5: Try the country-code app's global_* tables ──────────────────
    const globalResult = await processForGlobalReseller(payload);
    if (globalResult !== null) {
      return globalResult;
    }

    // ── STEP 5.6: Then the country-code app's customer accounts ───────────────
    const globalCustomerResult = await processForGlobalCustomer(payload);
    if (globalCustomerResult !== null) {
      return globalCustomerResult;
    }

    // ── STEP 6: Try legacy App 1 ──────────────────────────────────────────────
    const {
      transaction_id,
      amount_paid,
      settlement_amount,
      settlement_fee,
      receiver,
      customer,
      sender,
      timestamp,
    } = payload; // ← ADD THIS DESTRUCTURING

    const { data: virtualAccount } = await supabase
      .from("virtual_accounts")
      .select("user_id, account_number, account_name, bank_name")
      .eq("account_number", receiver.account_number)
      .eq("account_name", receiver.name)
      .single();

    if (virtualAccount) {
      console.log("Account found in App 1, processing normally...");

      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", virtualAccount.user_id)
        .single();

      if (!profile) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      const { data: existingTx } = await supabase
        .from("transactions")
        .select("id")
        .eq("reference", `Edges_Network_Web_${transaction_id}`)
        .single();

      if (existingTx) {
        return NextResponse.json({ message: "Already processed" });
      }

      const wallet = await resolveWalletForEmail(supabase, profile.email);

      if (!wallet) {
        return NextResponse.json(
          { error: "Wallet not found" },
          { status: 404 },
        );
      }

      const grossAmount = parseFloat(amount_paid);
      const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
      const xixaFee = grossAmount - xixaSettlementAmount;
      const platformFees = calculateFees(grossAmount);
      const finalNetAmount = calculateNetAmount(grossAmount);
      const currentBalance = parseFloat(wallet.balance || "0");
      const newBalance = currentBalance + finalNetAmount;

      const { error: balanceError } = await supabase
        .from("wallet")
        .update({ balance: newBalance.toString() })
        .eq("user_email", wallet.user_email);

      if (balanceError) {
        console.error("Failed to credit wallet:", wallet.user_email, balanceError);
        return NextResponse.json(
          { error: "Failed to credit wallet" },
          { status: 500 },
        );
      }

      await supabase.from("transactions").insert({
        user_email: wallet.user_email,
        type: "deposit",
        amount: finalNetAmount.toString(),
        status: "completed",
        reference: `Edges_Network_Web_${transaction_id}`,
        description: "Wallet funding",
        env: "live",
        metadata: {
          payment_method: "bank_transfer",
          bank_name: sender.bank,
          account_number: sender.account_number,
          sender_name: sender.name,
          receiver_account: receiver.account_number,
          receiver_bank: receiver.bank,
          xixa_settlement_fee: settlement_fee,
          xixa_raw_amount: amount_paid,
          platform_fees: platformFees,
          xixa_fee_absorbed: xixaFee,
          gross_after_xixa: xixaSettlementAmount,
          customer_name: customer?.name,
          customer_email: customer?.email,
          timestamp,
          original_reference: transaction_id,
          provider: "xixapay",
          verified_by: "xixapay-webhook",
          channel: "bank_transfer",
        },
      });

      await supabase.from("notifications").insert({
        user_id: virtualAccount.user_id,
        notification_type: "deposit",
        message: `₦${finalNetAmount.toLocaleString("en-NG", {
          minimumFractionDigits: 2,
        })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
        is_read: false,
        metadata: {
          transaction_id: `Edges_Network_Web_${transaction_id}`,
          amount: finalNetAmount,
          fee_charged: platformFees,
          sender: sender.name,
          bank: sender.bank,
        },
      });

      // The wallet, transaction and notification rows are already committed, so
      // a push failure must not fail the webhook — otherwise Xixapay sees a 500
      // for a payment that was in fact credited.
      try {
        await sendWebPushAction(
          virtualAccount.user_id,
          "💰 Wallet Funded",
          `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} added to your wallet`,
        );
      } catch (pushError) {
        console.error("Web push failed after wallet funding:", pushError);
      }

      console.log("App 1 wallet funded:", {
        user: profile.email,
        final_net: finalNetAmount,
        new_balance: newBalance,
      });

      return NextResponse.json({
        message: "Webhook processed successfully",
        transaction_id,
      });
    }

    // ── STEP 7: Try satellite apps ────────────────────────────────────────────
    console.log(
      "Account not in reseller stores or App 1, trying satellite apps...",
    );

    for (const app of satelliteApps()) {
      const result = await processForSatelliteApp(app, payload);
      if (result !== null) {
        return result;
      }
    }

    // ── STEP 8: Not found anywhere ────────────────────────────────────────────
    console.error("Account not found in any app:", receiver.account_number);
    return NextResponse.json(
      { error: "Account not found in any app" },
      { status: 404 },
    );
  } catch (error) {
    console.error("Webhook processing error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// // src/app/api/xixa-account/webhook/route.ts
// import { NextRequest, NextResponse } from "next/server";
// import { createServerClient } from "@/lib/supabase/server";
// import { createClient, SupabaseClient } from "@supabase/supabase-js";
// import crypto from "crypto";
// import { sendWebPushAction } from "@/app/actions/notifications";

// // ─── Types ────────────────────────────────────────────────────────────────────
// interface VirtualAccount {
//   reseller_id?: string;
//   customer_id?: string;
//   account_number: string;
//   account_name: string;
//   customer_email: string;
//   customer_name: string;
//   bank_name?: string;
// }

// interface XixaPayPayload {
//   transaction_id: string;
//   amount_paid: string;
//   settlement_amount?: string;
//   settlement_fee?: string;
//   receiver: {
//     account_number: string;
//     name: string;
//     bank: string;
//   };
//   customer?: {
//     name: string;
//     email: string;
//   };
//   sender: {
//     name: string;
//     bank: string;
//     account_number: string;
//   };
//   timestamp: string;
//   notification_status: string;
//   transaction_status: string;
// }

// interface AppConfig {
//   name: string;
//   txPrefix: string;
//   supabase: SupabaseClient;
//   walletTable: string;
//   walletUserColumn: string;
// }

// const SATELLITE_APPS: AppConfig[] = [
//   {
//     name: "App2 (Bimbo)",
//     txPrefix: "BB_",
//     supabase: createClient(
//       process.env.APP2_SUPABASE_URL!,
//       process.env.APP2_SUPABASE_SECRET_KEY!,
//     ),
//     walletTable: "wallets",
//     walletUserColumn: "user_id",
//   },
//   {
//     name: "App3 (Alheri)",
//     txPrefix: "AA_",
//     supabase: createClient(
//       process.env.APP3_SUPABASE_URL!,
//       process.env.APP3_SUPABASE_SECRET_KEY!,
//     ),
//     walletTable: "wallets",
//     walletUserColumn: "user_id",
//   },
// ];

// // ─── Fee calculation ──────────────────────────────────────────────────────────
// function calculateFees(grossAmount: number): number {
//   if (grossAmount >= 1 && grossAmount <= 9) return 0.2;
//   if (grossAmount >= 10 && grossAmount <= 49) return 3;
//   if (grossAmount >= 50 && grossAmount <= 99) return 5;
//   if (grossAmount >= 100 && grossAmount <= 299) return 10;
//   if (grossAmount >= 300 && grossAmount <= 499) return 20;
//   if (grossAmount >= 500 && grossAmount <= 999) return 50;
//   if (grossAmount >= 1000 && grossAmount <= 1499) return 70;
//   if (grossAmount >= 1500 && grossAmount <= 4999) return 100;
//   if (grossAmount >= 5000 && grossAmount <= 8999) return 150;
//   const steps = Math.floor((grossAmount - 9000) / 4000);
//   return 200 + steps * 50;
// }

// function calculateNetAmount(gross: number): number {
//   return gross - calculateFees(gross);
// }

// // ==============================================================================
// // RESELLER STORE PROCESSOR
// // ==============================================================================

// async function processForResellerStore(
//   supabase: SupabaseClient,
//   payload: XixaPayPayload,
// ): Promise<NextResponse | null> {
//   const { transaction_id, amount_paid, settlement_amount, settlement_fee, receiver, customer, sender, timestamp } = payload;
//   const reference = `EDGE_${transaction_id}`;

//   // 1. Check reseller_virtual_accounts
//   const { data: resellerAccount } = await supabase
//     .from("reseller_virtual_accounts")
//     .select("*")
//     .eq("account_number", receiver.account_number)
//     .eq("status", "active")
//     .single();

//   if (resellerAccount) {
//     console.log("[Reseller Store] Found in reseller_virtual_accounts:", resellerAccount.account_number);
//     return processResellerDeposit(supabase, payload, resellerAccount, "reseller", reference);
//   }

//   // 2. Check reseller_customer_virtual_accounts
//   const { data: customerAccount } = await supabase
//     .from("reseller_customer_virtual_accounts")
//     .select("*")
//     .eq("account_number", receiver.account_number)
//     .eq("status", "active")
//     .single();

//   if (customerAccount) {
//     console.log("[Reseller Store] Found in reseller_customer_virtual_accounts:", customerAccount.account_number);
//     return processResellerDeposit(supabase, payload, customerAccount, "customer", reference);
//   }

//   return null; // Not found in reseller tables
// }

// async function processResellerDeposit(
//   supabase: SupabaseClient,
//   payload: XixaPayPayload,
//   account: VirtualAccount,
//   accountType: "reseller" | "customer",
//   reference: string,
// ): Promise<NextResponse> {
//   const { transaction_id, amount_paid, settlement_amount, settlement_fee, receiver, customer, sender, timestamp } = payload;

//   // Duplicate check
//   const { data: existingTx } = await supabase
//     .from("reseller_transactions")
//     .select("id")
//     .eq("reference", reference)
//     .single();

//   if (existingTx) {
//     console.log("[Reseller Store] Already processed:", transaction_id);
//     return NextResponse.json({ message: "Already processed" });
//   }

//   // Calculate amounts
//   const grossAmount = parseFloat(amount_paid);
//   const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
//   const xixaFee = grossAmount - xixaSettlementAmount;
//   const platformFees = calculateFees(grossAmount);
//   const finalNetAmount = calculateNetAmount(grossAmount);

//   console.log("[Reseller Store] Fee breakdown:", {
//     accountType,
//     gross: grossAmount,
//     xixa_fee: xixaFee,
//     platform_fees: platformFees,
//     final_net: finalNetAmount,
//   });

//   if (accountType === "reseller") {
//     // ================================================================
//     // RESELLER DEPOSIT
//     // ================================================================

//     // Get wallet
//     const { data: wallet, error: walletError } = await supabase
//       .from("reseller_wallets")
//       .select("id, balance")
//       .eq("reseller_id", account.reseller_id)
//       .single();

//     let currentBalance = 0;

//     if (walletError || !wallet) {
//       // Create wallet if it doesn't exist
//       console.log("[Reseller Store] Creating new reseller wallet");
//       await supabase.from("reseller_wallets").insert({
//         reseller_id: account.reseller_id,
//         balance: finalNetAmount,
//         total_sales: 0,
//         total_profit: 0,
//       });
//     } else {
//       currentBalance = parseFloat(wallet.balance || "0");
//       const newBalance = currentBalance + finalNetAmount;

//       await supabase
//         .from("reseller_wallets")
//         .update({ balance: newBalance, updated_at: new Date().toISOString() })
//         .eq("reseller_id", account.reseller_id);
//     }

//     const newBalance = currentBalance + finalNetAmount;

//     // Record transaction
//     const { error: txError } = await supabase
//       .from("reseller_transactions")
//       .insert({
//         reseller_id: account.reseller_id,
//         amount: finalNetAmount,
//         type: "deposit",
//         status: "completed",
//         reference,
//         metadata: {
//           payment_method: "bank_transfer",
//           bank_name: sender.bank,
//           account_number: sender.account_number,
//           sender_name: sender.name,
//           receiver_account: receiver.account_number,
//           receiver_bank: receiver.bank,
//           gross_amount: grossAmount,
//           platform_fees: platformFees,
//           xixa_fee: xixaFee,
//           final_net: finalNetAmount,
//           previous_balance: currentBalance,
//           new_balance: newBalance,
//           customer_name: customer?.name,
//           customer_email: customer?.email,
//           timestamp,
//           provider: "xixapay",
//           verified_by: "reseller-webhook",
//         },
//       });

//     if (txError) {
//       console.error("[Reseller Store] Failed to record transaction:", txError);
//     }

//     // Notification
//     const { error: notifError } = await supabase
//       .from("reseller_notifications")
//       .insert({
//         reseller_id: account.reseller_id,
//         notification_type: "deposit",
//         message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
//         is_read: false,
//         metadata: {
//           transaction_id: reference,
//           amount: finalNetAmount,
//           fee_charged: platformFees,
//           sender: sender.name,
//           bank: sender.bank,
//         },
//       });

//     if (notifError) {
//       console.error(
//         "[Reseller Store] Failed to create notification:",
//         notifError,
//       );
//     }

//     console.log("[Reseller Store] Reseller wallet funded:", {
//       reseller_id: account.reseller_id,
//       final_net: finalNetAmount,
//       new_balance: newBalance,
//     });
//   } else {
//     // ================================================================
//     // CUSTOMER DEPOSIT
//     // ================================================================

//     // Get wallet
//     const { data: wallet, error: walletError } = await supabase
//       .from("reseller_customer_wallets")
//       .select("id, balance")
//       .eq("reseller_id", account.reseller_id)
//       .eq("customer_id", account.customer_id)
//       .single();

//     let currentBalance = 0;

//     if (walletError || !wallet) {
//       // Create wallet if it doesn't exist
//       console.log("[Reseller Store] Creating new customer wallet");
//       await supabase.from("reseller_customer_wallets").insert({
//         reseller_id: account.reseller_id,
//         customer_id: account.customer_id,
//         balance: finalNetAmount,
//         total_spent: 0,
//       });
//     } else {
//       currentBalance = parseFloat(wallet.balance || "0");
//       const newBalance = currentBalance + finalNetAmount;

//       await supabase
//         .from("reseller_customer_wallets")
//         .update({ balance: newBalance, updated_at: new Date().toISOString() })
//         .eq("id", wallet.id);
//     }

//     const newBalance = currentBalance + finalNetAmount;

//     // Record order as deposit
//     // ✅ RECORD CUSTOMER TRANSACTION
//     const { error: txError } = await supabase
//       .from("reseller_customer_transactions")
//       .insert({
//         reseller_id: account.reseller_id,
//         customer_id: account.customer_id,
//         type: "deposit",
//         amount: grossAmount, // Original amount before fees
//         fee: platformFees, // Total fees charged
//         net_amount: finalNetAmount, // Amount actually credited
//         previous_balance: currentBalance,
//         new_balance: newBalance,
//         reference: `DEP_${transaction_id}`,
//         status: "completed",
//         description: `Wallet funding via ${sender.bank}`,
//         metadata: {
//           payment_method: "bank_transfer",
//           bank_name: sender.bank,
//           account_number: sender.account_number,
//           sender_name: sender.name,
//           receiver_account: receiver.account_number,
//           receiver_bank: receiver.bank,
//           gross_amount: grossAmount,
//           platform_fees: platformFees,
//           xixa_fee: xixaFee,
//           xixa_settlement_amount: xixaSettlementAmount,
//           customer_email: account.customer_email,
//           customer_name: account.customer_name,
//           timestamp,
//           provider: "xixapay",
//           verified_by: "reseller-webhook",
//         },
//       });

//     if (txError) {
//       console.error(
//         "[Reseller Store] Failed to record customer transaction:",
//         txError,
//       );
//     }

//     // Notification
//     const { error: notifError } = await supabase
//       .from("reseller_customer_notifications")
//       .insert({
//         reseller_id: account.reseller_id,
//         customer_id: account.customer_id,
//         notification_type: "deposit",
//         message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
//         is_read: false,
//         metadata: {
//           transaction_id: `DEP_${transaction_id}`,
//           amount: finalNetAmount,
//           fee_charged: platformFees,
//           sender: sender.name,
//           bank: sender.bank,
//         },
//       });

//     if (notifError) {
//       console.error(
//         "[Reseller Store] Failed to create notification:",
//         notifError,
//       );
//     }

//     console.log("[Reseller Store] Customer wallet funded:", {
//       customer_id: account.customer_id,
//       reseller_id: account.reseller_id,
//       gross: grossAmount,
//       fees: platformFees,
//       final_net: finalNetAmount,
//       new_balance: newBalance,
//     });
//   }

//   return NextResponse.json({
//     message: `Processed ${accountType} deposit`,
//     transaction_id,
//   });
// }

// // ─── Generic satellite app processor ─────────────────────────────────────────
// async function processForSatelliteApp(
//   app: AppConfig,
//   payload: XixaPayPayload,
// ): Promise<NextResponse | null> {
//   const {
//     transaction_id,
//     amount_paid,
//     settlement_amount,
//     settlement_fee,
//     receiver,
//     customer,
//     sender,
//     timestamp,
//   } = payload;
//   const db = app.supabase;

//   const { data: virtualAccount, error: accountError } = await db
//     .from("virtual_accounts")
//     .select("user_id, account_number, account_name, bank_name")
//     .eq("account_number", receiver.account_number)
//     .eq("account_name", receiver.name)
//     .single();

//   if (accountError || !virtualAccount) {
//     console.log(`[${app.name}] Account not found: ${receiver.account_number}`);
//     return null;
//   }

//   console.log(`[${app.name}] Account found! Processing...`);

//   const { data: profile, error: profileError } = await db
//     .from("profiles")
//     .select("email")
//     .eq("id", virtualAccount.user_id)
//     .single();

//   if (profileError || !profile) {
//     console.error(`[${app.name}] Profile not found for user:`, virtualAccount.user_id);
//     return NextResponse.json({ error: `[${app.name}] User not found` }, { status: 404 });
//   }

//   const reference = `${app.txPrefix}${transaction_id}`;
//   const { data: existingTx } = await db
//     .from("transactions")
//     .select("id")
//     .eq("reference", reference)
//     .single();

//   if (existingTx) {
//     console.log(`[${app.name}] Already processed:`, transaction_id);
//     return NextResponse.json({ message: "Already processed" });
//   }

//   const walletLookupValue = app.walletUserColumn === "user_email" ? profile.email : virtualAccount.user_id;

//   const { data: wallet, error: walletError } = await db
//     .from(app.walletTable)
//     .select("id, balance")
//     .eq(app.walletUserColumn, walletLookupValue)
//     .single();

//   if (walletError || !wallet) {
//     console.error(`[${app.name}] Wallet not found for:`, walletLookupValue);
//     return NextResponse.json({ error: `[${app.name}] Wallet not found` }, { status: 404 });
//   }

//   const grossAmount = parseFloat(amount_paid);
//   const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
//   const xixaFee = grossAmount - xixaSettlementAmount;
//   const platformFees = calculateFees(grossAmount);
//   const finalNetAmount = calculateNetAmount(grossAmount);
//   const currentBalance = parseFloat(wallet.balance || "0");
//   const newBalance = currentBalance + finalNetAmount;

//   console.log(`[${app.name}] Fee breakdown:`, {
//     gross: grossAmount,
//     xixa_fee: xixaFee,
//     platform_fees: platformFees,
//     final_net: finalNetAmount,
//     new_balance: newBalance,
//   });

//   const { error: updateError } = await db
//     .from(app.walletTable)
//     .update({
//       balance: newBalance.toString(),
//       updated_at: new Date().toISOString(),
//     })
//     .eq(app.walletUserColumn, walletLookupValue);

//   if (updateError) {
//     console.error(`[${app.name}] Failed to update wallet:`, updateError);
//     return NextResponse.json({ error: `[${app.name}] Failed to update wallet` }, { status: 500 });
//   }

//   const { error: txError } = await db.from("transactions").insert({
//     user_id: virtualAccount.user_id,
//     type: "deposit",
//     service: "Wallet Funding",
//     network: receiver.bank || "Bank Transfer",
//     amount: finalNetAmount.toString(),
//     previous_balance: currentBalance.toString(),
//     new_balance: newBalance.toString(),
//     status: "completed",
//     reference,
//     description: `Wallet funded via ${receiver.bank}`,
//     provider_reference: transaction_id,
//     provider_response: {
//       payment_method: "bank_transfer",
//       bank_name: sender.bank,
//       account_number: sender.account_number,
//       sender_name: sender.name,
//       receiver_account: receiver.account_number,
//       receiver_bank: receiver.bank,
//       xixa_settlement_fee: settlement_fee,
//       xixa_raw_amount: amount_paid,
//       platform_fees: platformFees,
//       xixa_fee_absorbed: xixaFee,
//       gross_after_xixa: xixaSettlementAmount,
//       customer_name: customer?.name,
//       customer_email: customer?.email,
//       timestamp,
//       original_reference: transaction_id,
//       provider: "xixapay",
//       verified_by: `${app.name}-webhook-forward`,
//       channel: "bank_transfer",
//     },
//     completed_at: new Date().toISOString(),
//   });

//   if (txError) {
//     console.error(`[${app.name}] Failed to record transaction:`, txError);
//   }

//   await db.from("notifications").insert({
//     user_id: virtualAccount.user_id,
//     notification_type: "deposit",
//     message: `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
//     is_read: false,
//     metadata: {
//       transaction_id: reference,
//       amount: finalNetAmount,
//       fee_charged: platformFees,
//       sender: sender.name,
//       bank: sender.bank,
//     },
//   });

//   console.log(`[${app.name}] Processed successfully:`, {
//     user: profile.email,
//     final_net: finalNetAmount,
//     new_balance: newBalance,
//   });

//   return NextResponse.json({
//     message: `Processed by ${app.name}`,
//     transaction_id,
//   });
// }

// // ==============================================================================
// // MAIN WEBHOOK HANDLER
// // ==============================================================================

// // ==============================================================================
// // MAIN WEBHOOK HANDLER
// // ==============================================================================

// export async function POST(req: NextRequest) {
//   try {
//     // 1. Raw body + signature
//     const rawBody = await req.text();
//     const signature = req.headers.get("xixapay");

//     if (!signature) {
//       return NextResponse.json({ error: "Missing signature" }, { status: 400 });
//     }

//     // 2. Verify signature
//     const calculatedSignature = crypto
//       .createHmac("sha256", process.env.XIXAPAY_SECRET_KEY!)
//       .update(rawBody)
//       .digest("hex");

//     if (calculatedSignature !== signature) {
//       console.error("Invalid webhook signature");
//       return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
//     }

//     // 3. Parse payload
//     const payload: XixaPayPayload = JSON.parse(rawBody);
//     console.log("Webhook received:", {
//       status: payload.notification_status,
//       transaction_id: payload.transaction_id,
//       amount: payload.amount_paid,
//       receiver_account: payload.receiver?.account_number,
//     });

//     // 4. Only process successful payments
//     if (
//       payload.notification_status !== "payment_successful" ||
//       payload.transaction_status !== "success"
//     ) {
//       return NextResponse.json({ message: "Ignored" });
//     }

//     const supabase = await createServerClient();

//     // ── STEP 5: Try reseller store tables FIRST ───────────────────────────────
//     const resellerResult = await processForResellerStore(supabase, payload);
//     if (resellerResult !== null) {
//       return resellerResult;
//     }

//     // ── STEP 6: Try legacy App 1 ──────────────────────────────────────────────
//     const {
//       transaction_id,
//       amount_paid,
//       settlement_amount,
//       settlement_fee,
//       receiver,
//       customer,
//       sender,
//       timestamp
//     } = payload; // ← ADD THIS DESTRUCTURING

//     const { data: virtualAccount } = await supabase
//       .from("virtual_accounts")
//       .select("user_id, account_number, account_name, bank_name")
//       .eq("account_number", receiver.account_number)
//       .eq("account_name", receiver.name)
//       .single();

//     if (virtualAccount) {
//       console.log("Account found in App 1, processing normally...");

//       const { data: profile } = await supabase
//         .from("profiles")
//         .select("email")
//         .eq("id", virtualAccount.user_id)
//         .single();

//       if (!profile) {
//         return NextResponse.json({ error: "User not found" }, { status: 404 });
//       }

//       const { data: existingTx } = await supabase
//         .from("transactions")
//         .select("id")
//         .eq("reference", `Edges_Network_Web_${transaction_id}`)
//         .single();

//       if (existingTx) {
//         return NextResponse.json({ message: "Already processed" });
//       }

//       const { data: wallet, error: walletError } = await supabase
//         .from("wallet")
//         .select("balance")
//         .eq("user_email", profile.email)
//         .single();

//       if (walletError || !wallet) {
//         return NextResponse.json(
//           { error: "Wallet not found" },
//           { status: 404 },
//         );
//       }

//       const grossAmount = parseFloat(amount_paid);
//       const xixaSettlementAmount = parseFloat(settlement_amount || amount_paid);
//       const xixaFee = grossAmount - xixaSettlementAmount;
//       const platformFees = calculateFees(grossAmount);
//       const finalNetAmount = calculateNetAmount(grossAmount);
//       const currentBalance = parseFloat(wallet.balance || "0");
//       const newBalance = currentBalance + finalNetAmount;

//       await supabase
//         .from("wallet")
//         .update({ balance: newBalance.toString() })
//         .eq("user_email", profile.email);

//       await supabase.from("transactions").insert({
//         user_email: profile.email,
//         type: "deposit",
//         amount: finalNetAmount.toString(),
//         status: "completed",
//         reference: `Edges_Network_Web_${transaction_id}`,
//         description: `Wallet funding via ${receiver.bank}`,
//         env: "live",
//         metadata: {
//           payment_method: "bank_transfer",
//           bank_name: sender.bank,
//           account_number: sender.account_number,
//           sender_name: sender.name,
//           receiver_account: receiver.account_number,
//           receiver_bank: receiver.bank,
//           xixa_settlement_fee: settlement_fee,
//           xixa_raw_amount: amount_paid,
//           platform_fees: platformFees,
//           xixa_fee_absorbed: xixaFee,
//           gross_after_xixa: xixaSettlementAmount,
//           customer_name: customer?.name,
//           customer_email: customer?.email,
//           timestamp,
//           original_reference: transaction_id,
//           provider: "xixapay",
//           verified_by: "xixapay-webhook",
//           channel: "bank_transfer",
//         },
//       });

//       await supabase.from("notifications").insert({
//         user_id: virtualAccount.user_id,
//         notification_type: "deposit",
//         message: `₦${finalNetAmount.toLocaleString("en-NG", {
//           minimumFractionDigits: 2,
//         })} has been added to your wallet from ${sender.bank} (after ₦${platformFees.toLocaleString()} fee)`,
//         is_read: false,
//         metadata: {
//           transaction_id: `Edges_Network_Web_${transaction_id}`,
//           amount: finalNetAmount,
//           fee_charged: platformFees,
//           sender: sender.name,
//           bank: sender.bank,
//         },
//       });

//       await sendWebPushAction(
//         virtualAccount.user_id,
//         "💰 Wallet Funded",
//         `₦${finalNetAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 })} added to your wallet`,
//       );

//       console.log("App 1 wallet funded:", {
//         user: profile.email,
//         final_net: finalNetAmount,
//         new_balance: newBalance,
//       });

//       return NextResponse.json({
//         message: "Webhook processed successfully",
//         transaction_id,
//       });
//     }

//     // ── STEP 7: Try satellite apps ────────────────────────────────────────────
//     console.log("Account not in reseller stores or App 1, trying satellite apps...");

//     for (const app of SATELLITE_APPS) {
//       const result = await processForSatelliteApp(app, payload);
//       if (result !== null) {
//         return result;
//       }
//     }

//     // ── STEP 8: Not found anywhere ────────────────────────────────────────────
//     console.error("Account not found in any app:", receiver.account_number);
//     return NextResponse.json(
//       { error: "Account not found in any app" },
//       { status: 404 },
//     );
//   } catch (error) {
//     console.error("Webhook processing error:", error);
//     return NextResponse.json(
//       { error: "Internal server error" },
//       { status: 500 },
//     );
//   }
// }
