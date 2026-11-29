import type { Metadata } from "next";
import LegalPage, { Bullets, Section } from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/constants/support";

export const metadata: Metadata = {
  title: { absolute: "Terms of Service - Edges Network" },
  description:
    "The rules for using Edges Network: reseller status, product pricing, deposit fees, failed-transaction refunds, account deletion and termination.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Edges Network · Legal"
      title="Terms of Service"
      intro="These terms are the agreement between you and Edges Network for the use of our website, Android app and services. By creating an account or buying anything from us, you accept them."
    >
      <Section title="1. Who we are">
        <p>
          Edges Network is a Nigerian digital services platform that sells data
          bundles, airtime, bill payments and exam pins. We are a reseller: we
          buy from the mobile networks, billers and examination bodies, and pass
          those products on to you.
        </p>
      </Section>

      <Section title="2. Your account">
        <p>
          You create an account with a username, an email address and a
          password. You must give accurate details and keep them current.
        </p>
        <Bullets
          items={[
            "You are responsible for everything done with your account, including your transaction PIN. Never share your password or PIN with anyone, including anyone who claims to work for Edges Network.",
            "Tell us immediately if you believe someone else has access to your account.",
            "One account per person. Accounts must not be created with someone else's identity or email.",
            "You must be at least 18 years old to hold an account.",
          ]}
        />
      </Section>

      <Section title="3. What we sell">
        <Bullets
          items={[
            "Data bundles for MTN, Airtel, Glo and 9mobile.",
            "Discounted airtime.",
            "Electricity tokens and bill payments.",
            "Cable TV subscriptions and pins.",
            "WAEC, NECO and NABTEB result-checker pins.",
            "Hot data deals and flash sales.",
          ]}
        />
        <p>
          Hot data deals are discounted by Edges Network from our own margin
          and stay available while the plan is on sale.
        </p>
        <p>
          Flash sales are different. They are discounted by the network
          providers and run only during promotional periods. Each flash sale is
          limited to the stock the provider allocates, so it ends when the
          promotional period closes, when the stock is finished, or when the
          provider withdraws it, whichever comes first.
        </p>
        <p>
          Once the stock is finished the plan goes back to its normal price, if
          it is still offered at all, and the flash sale price cannot be
          claimed afterwards. A flash sale price is not a permanent price and
          does not apply outside its promotional period.
        </p>
      </Section>

      <Section title="4. Products are sold as is">
        <p>
          We are not the producer of the products we sell. Data, airtime,
          tokens, subscriptions and exam pins are supplied by the networks,
          billers and examination bodies, and they are sold to you as is, on
          the terms those providers set.
        </p>
        <p>
          We do not manufacture, control or warrant those products, and we
          cannot change a provider's pricing, coverage, validity period or
          release schedule.
        </p>
      </Section>

      <Section title="5. Pricing">
        <p>
          Prices change. Network providers revise their rates constantly, so
          the prices on Edges Network fluctuate with what the providers charge
          us, with or without notice.
        </p>
        <p>
          The price shown at checkout is the price you pay for that order. We
          do not guarantee that a price seen earlier will still apply later.
        </p>
      </Section>

      <Section title="6. Wallet and deposits">
        <Bullets
          items={[
            "A deposit fee applies to every deposit. The fee is shown before you confirm the deposit.",
            "Deposits normally appear in your wallet within 3 hours at most.",
            "If a deposit has not appeared after 3 hours, contact support with the payment reference and we will trace it.",
            "Your wallet is a stored balance for buying things on Edges Network. It is not a bank account, it earns no interest, and it is not covered by deposit insurance.",
          ]}
        />
      </Section>

      <Section title="7. Failed transactions and refunds">
        <p>
          When a transaction genuinely fails, the money is refunded. Where our
          systems can detect the failure, the refund is automatic.
        </p>
        <Bullets
          items={[
            "Refunds are made to your Edges Network wallet, not to your bank account or as cash.",
            "A transaction is not failed if the product was delivered to the number or meter you supplied. Check the recipient details before you pay — a wrong phone number, meter number or smartcard number is not a failed transaction.",
            "Airtime and exam pins cannot be reversed once they have been delivered or revealed, so they are not refundable after delivery.",
            "If you believe a failed transaction was not refunded, report it within 7 days with the transaction reference.",
          ]}
        />
      </Section>

      <Section title="8. Delivery">
        <p>
          Most orders complete within seconds. Some take longer when a network
          or biller is slow, and a few can take up to a few hours during
          provider downtime. We do not guarantee a delivery time for any
          individual order.
        </p>
      </Section>

      <Section title="9. No guarantee of service">
        <p>
          We work to keep Edges Network available, but we do not guarantee that
          it will always be online, error free, or that every product will
          always be in stock. We may take the service down for maintenance, and
          providers may be unavailable through no fault of ours.
        </p>
        <p>
          We may add, change or discontinue any plan, price or product at any
          time.
        </p>
      </Section>

      <Section title="10. Acceptable use">
        <Bullets
          items={[
            "Do not use Edges Network for fraud, money laundering, or to pay for anything with a card or bank account that is not yours.",
            "Do not raise chargebacks or payment disputes for products that were delivered.",
            "Do not abuse promotions, flash sales or referral rewards, including with multiple accounts or automated tools.",
            "Do not resell through Edges Network outside the reseller programme, or copy, scrape or overload our systems.",
          ]}
        />
      </Section>

      <Section title="11. Suspension and termination">
        <p>
          We may discontinue any plan at any time, and we may suspend or
          terminate any account that violates these terms, that we reasonably
          believe is being used for fraud, or where the law requires it.
        </p>
        <p>
          Violation of these terms can lead to immediate termination. You can
          appeal by emailing {SUPPORT_EMAIL}, and we will review the decision.
        </p>
      </Section>

      <Section title="12. Deleting your account">
        <p>
          You can delete your account yourself from the website or the Android
          app, or by emailing us and asking us to delete it. Deleting your
          account is permanent: you forfeit any wallet balance in it and all of
          your purchase history.
        </p>
      </Section>

      <Section title="13. Notifications">
        <p>
          Push notifications are optional. You can decline them when asked, or
          turn them off later in your device settings, without losing access to
          the service.
        </p>
      </Section>

      <Section title="14. Our responsibility to you">
        <p>
          To the extent the law allows, our responsibility for any order is
          limited to the amount you paid for that order. We are not liable for
          losses caused by network or provider downtime, by details you entered
          incorrectly, or for indirect losses such as lost profit or lost
          opportunity.
        </p>
        <p>
          Nothing in these terms removes a right you have under Nigerian
          consumer law that cannot be excluded.
        </p>
      </Section>

      <Section title="15. Changes to these terms">
        <p>
          We may update these terms as the service changes. The date at the top
          of this page shows the current version, and continuing to use Edges
          Network after an update means you accept it.
        </p>
      </Section>

      <Section title="16. Governing law">
        <p>
          These terms are governed by the laws of the Federal Republic of
          Nigeria, and disputes are subject to the jurisdiction of Nigerian
          courts.
        </p>
      </Section>
    </LegalPage>
  );
}
