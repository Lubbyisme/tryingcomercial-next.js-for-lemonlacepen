import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Legal & client care",
  description:
    "Imprint, privacy, terms, shipping, care and cookie information for Lemonlacepen.",
  robots: { index: false },
};

export default function LegalPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container page-hero__grid">
          <div>
            <p className="eyebrow">Client care</p>
            <h1 className="h1" style={{ marginTop: 20 }}>
              Legal &
              <br />
              practical.
            </h1>
          </div>
          <p className="lede">
            Everything a customer is entitled to read before spending money with
            a small brand — kept short enough to actually be read.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="legal">
            <p className="notice">
            Placeholder text. Replace the company name, registered address, tax
            number and returns address with your own before the shop opens — an
            imprint, a returns address and a withdrawal notice are required for
            B2C sales in the EU.
          </p>

          <section id="imprint">
            <h2>Imprint</h2>
            <p>
              Lemonlacepen · [Registered company name] · [Street and number] ·
              [Postcode, City] · [Country]
            </p>
            <p>
              Tax ID: [Tax number] · Contact:{" "}
              <a href="mailto:info@lemonlacepen.com">info@lemonlacepen.com</a> ·
              Responsible for content: [Name]
            </p>
          </section>

          <section id="shipping">
            <h2>Shipping & returns</h2>
            <p>
              Orders are dispatched from our studio through our logistics partner.
              Delivery estimates, carriers and rates are shown at checkout;
              nothing is charged before an order is confirmed. Import duties or
              sales tax may apply depending on your country and are shown or
              collected at checkout where possible.
            </p>
            <p>
              You may withdraw from a purchase within 14 days of receiving it.
              Personalised items are excluded from the right of withdrawal, as
              permitted under EU consumer law.
            </p>
          </section>

          <section id="care">
            <h2>Care guide</h2>
            <p>
              Fabric trims: hand wash cold with a mild detergent, press on the
              reverse while slightly damp, never tumble dry. Lace softens with
              wear — this is intended.
            </p>
            <p>
              Paper: keep away from sustained humidity and direct sun. A fountain
              pen, a gel pen and a pencil are all welcome; alcohol markers may
              show through.
            </p>
          </section>

          <section id="privacy">
            <h2>Privacy</h2>
            <p>
              We collect the email address you give us for Studio Notes, and the
              details needed to fulfil an order — your name, delivery address,
              email address and the items you ordered. Order records are kept for
              six years, as EU tax law requires; newsletter data is kept until you
              unsubscribe. Payments are handled by PayPal, which receives your
              payment details directly; we never see your card number. We do not
              sell data. You can ask for a copy, a correction or a deletion at any
              time by writing to{" "}
              <a href="mailto:info@lemonlacepen.com">info@lemonlacepen.com</a>.
            </p>
            <p>
              Newsletter data is held by our email provider under a data
              processing agreement and removed on unsubscribe.
            </p>
          </section>

          <section id="terms">
            <h2>Terms</h2>
            <p>
              Prices are shown in US dollars. Sales tax is calculated at checkout
              where applicable. Shipping costs, if any, are shown before payment.
              Statutory warranty rights under EU law apply in addition to anything
              written here.
            </p>
          </section>

          <section id="cookies">
            <h2>Cookies</h2>
            <p>
              This site uses one essential cookie, which keeps your bag between
              pages. We do not use advertising or tracking cookies. Traffic is
              measured with Cloudflare Web Analytics, which sets no cookies and
              does not identify individual visitors, so it needs no consent
              banner.
            </p>
          </section>

          <section id="faq">
            <h2>FAQ</h2>
            <p>
              <strong>Is the collection available now?</strong> Not yet. The first
              release is in preparation; Studio Notes gets access first.
            </p>
            <p>
              <strong>Where do you ship?</strong> We ship to the United States,
              Canada, the United Kingdom, Australia, New Zealand and the European
              Union. Delivery times and rates are shown at checkout.
            </p>
            <p>
              <strong>Can I request a custom cover?</strong> Small batches come
              first. Made-to-measure is planned for a later release.
            </p>
          </section>
          </div>
        </div>
      </section>
    </>
  );
}
