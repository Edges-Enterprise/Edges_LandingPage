import type { Metadata } from "next";
import LegalPage, { Bullets, Section } from "@/components/LegalPage";
import { SUPPORT_EMAIL } from "@/constants/support";

export const metadata: Metadata = {
  title: { absolute: "Privacy Policy - Edges Network" },
  description:
    "What Edges Network collects, why we collect it, how your BVN is used to open a virtual account without being stored, who we share data with, and how to delete your account.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Edges Network · Legal"
      title="Privacy Policy"
      intro="This policy explains what personal information Edges Network collects, why we collect it, who we share it with, and the control you have over it. It applies to our website, our Android app and our support channels."
    >
      <Section title="1. Who we are">
        <p>
          Edges Network is a Nigerian digital services platform selling data
          bundles, airtime, bill payments and exam pins. We handle personal
          data in line with the Nigeria Data Protection Act 2023. Our contact
          for privacy matters is {SUPPORT_EMAIL}.
        </p>
      </Section>

      <Section title="2. What we collect">
        <Bullets
          items={[
            "Account details: your username, email address and a hashed password. Your transaction PIN is stored hashed, never in plain text.",
            "Contact details: your phone number, so we can reach you about an order or a deposit.",
            "Transaction details: what you bought, the amount, the recipient number or meter number, the status and the reference.",
            "Wallet details: your balance, deposits, and the virtual account issued to you.",
            "Device details when you allow notifications: a push token so we can reach your device, plus basic technical data such as the app version.",
            "Support messages: anything you send us by email, WhatsApp or the in-app form.",
          ]}
        />
      </Section>

      <Section title="3. Your BVN">
        <p>
          We do not store your BVN. Nigerian law requires that a virtual
          account be tied to a verified identity, so your BVN is passed to the
          licensed partner that issues your virtual account, and only for that
          purpose.
        </p>
        <p>
          What we keep afterwards is the virtual account number and bank name
          that the partner returns to us, not the BVN itself.
        </p>
      </Section>

      <Section title="4. Why we use your information">
        <Bullets
          items={[
            "To create and run your account, and to open your virtual account.",
            "To deliver the data, airtime, tokens, subscriptions and pins you buy.",
            "To credit your wallet, apply deposit fees and process refunds for failed transactions.",
            "To answer support requests and investigate failed or disputed orders.",
            "To prevent fraud, abuse and chargebacks, and to keep records the law requires.",
            "To send order updates, and — only if you allow it — promotions and notifications.",
          ]}
        />
        <p>
          We rely on your agreement with us, on legal obligations such as
          financial record-keeping, on our legitimate interest in preventing
          fraud, and on your consent for optional notifications and marketing.
          You can withdraw consent at any time.
        </p>
      </Section>

      <Section title="5. Who we share it with">
        <Bullets
          items={[
            "Mobile networks, billers and examination bodies, so your order can be delivered.",
            "The licensed payment partner that issues your virtual account and confirms deposits.",
            "Our hosting and database provider, which stores the data on our behalf.",
            "Google Firebase, which delivers push notifications to your device.",
            "Regulators, courts or law enforcement, where the law compels us to disclose.",
          ]}
        />
        <p>
          We do not sell your personal data, and we do not share it with
          advertisers.
        </p>
      </Section>

      <Section title="6. Notifications are optional">
        <p>
          Push notifications are optional. If you decline the permission, the
          rest of the service still works. You can turn notifications off later
          in your device settings or in the app.
        </p>
      </Section>

      <Section title="7. How long we keep it">
        <p>
          We keep account data while your account exists. Transaction records
          are kept for as long as Nigerian financial record-keeping rules
          require, even after you delete your account. When you ask us to
          delete your account, we remove your profile, PIN, phone number and
          notification token; what remains is the minimum transaction record
          the law requires, kept restricted and used only for audit and
          dispute resolution.
        </p>
      </Section>

      <Section title="8. Your rights">
        <Bullets
          items={[
            "Ask for a copy of the personal data we hold about you.",
            "Ask us to correct anything inaccurate.",
            "Ask us to delete your account and the data attached to it.",
            "Ask us to restrict or stop certain processing, or object to it.",
            "Withdraw consent for notifications or marketing at any time.",
            "Complain to the Nigeria Data Protection Commission if you are not satisfied with our response.",
          ]}
        />
        <p>
          Write to {SUPPORT_EMAIL} to exercise any of these. We reply within 3
          business days.
        </p>
      </Section>

      <Section title="9. Deleting your account">
        <p>
          You can delete your account from the website or the Android app, or
          by emailing us. Deletion is permanent: it forfeits any wallet balance
          and all of your purchase history. Read the terms of service for what
          deletion means while an order is still pending or a dispute is open.
        </p>
      </Section>

      <Section title="10. How we protect your data">
        <Bullets
          items={[
            "Traffic between your device and Edges Network is encrypted in transit.",
            "Passwords and transaction PINs are stored hashed, so nobody at Edges Network can read them.",
            "Access to customer data is limited to staff and systems that need it to deliver orders or resolve issues.",
            "Payments are confirmed through our licensed partner, so your card or bank credentials never reach us.",
          ]}
        />
      </Section>

      <Section title="11. Children">
        <p>
          Edges Network is for people aged 18 and over. We do not knowingly
          collect data from anyone under 18. If you believe a minor has opened
          an account, write to us and we will close it.
        </p>
      </Section>

      <Section title="12. Cookies and local storage">
        <p>
          We use cookies and local storage to keep you signed in and to
          remember your preferences. We do not use third-party advertising
          trackers on Edges Network.
        </p>
      </Section>

      <Section title="13. Where your data is processed">
        <p>
          Our database and hosting providers may process data on servers
          outside Nigeria. Where that happens, we rely on providers that offer
          appropriate safeguards for personal data.
        </p>
      </Section>

      <Section title="14. Changes to this policy">
        <p>
          If we change how we handle personal data, we update this page and the
          date at the top. Significant changes will be announced in the app.
        </p>
      </Section>
    </LegalPage>
  );
}
