import type { Metadata } from "next";
import type { ReactNode } from "react";

// This page is a general-information template, not legal advice.
// Every value in [BRACKETED PLACEHOLDERS] must be confirmed by the operator
// before launch; do not replace address or entity details with guesses.

export const metadata: Metadata = {
  title: "Shipping, returns, tax & privacy",
  description:
    "Lemonlacepen policies for U.S. and international orders: returns, shipping delays, sales tax, customs, product safety, privacy and EU/UK withdrawal rights.",
  robots: { index: false },
};

const sectionStyle = { scrollMarginTop: "96px" } as const;

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul
      style={{
        margin: "0 0 12px",
        paddingLeft: "1.15rem",
        color: "var(--ink-soft)",
        fontSize: "0.9rem",
        lineHeight: 1.8,
      }}
    >
      {items.map((item, index) => (
        <li key={index} style={{ marginBottom: 6 }}>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function LegalPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container page-hero__grid">
          <div>
            <p className="eyebrow">Client care</p>
            <h1 className="h1" style={{ marginTop: 20 }}>
              Legal &amp;
              <br />
              practical.
            </h1>
          </div>
          <p className="lede">
            The policies that matter before and after an order — written to be
            read, with the details that still need confirmation clearly marked.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="legal">
            <p>
              <strong>Last updated:</strong>{" "}
              <time dateTime="2026-12-19">December 19, 2026</time>
            </p>

            <p className="notice">
              <strong>Some business details are not confirmed yet.</strong>{" "}
              The legal entity name, customer-support email, return/RMA address
              and company postal address below are shown as placeholders. They
              will be replaced with real information before the shop opens; we
              will not invent an address or company identity.
            </p>

            <nav aria-label="On this page" style={{ padding: "18px 0 8px" }}>
              <p>
                <strong>On this page</strong>
              </p>
              <p style={{ lineHeight: 2 }}>
                <a href="#returns">Returns &amp; exchanges</a> ·{" "}
                <a href="#shipping">Shipping &amp; delivery</a> ·{" "}
                <a href="#tax">Sales tax</a> ·{" "}
                <a href="#customs">Customs &amp; duties</a> ·{" "}
                <a href="#origin-safety">Origin, materials &amp; safety</a> ·{" "}
                <a href="#privacy">Privacy (CCPA/CPRA)</a> ·{" "}
                <a href="#eu-uk">EU/UK withdrawal right</a> ·{" "}
                <a href="#contact">Contact &amp; imprint</a>
              </p>
              <p style={{ lineHeight: 2 }}>
                Also: <a href="#terms">Terms of sale</a> ·{" "}
                <a href="#cookies">Cookies</a> · <a href="#care">Care guide</a>{" "}
                · <a href="#faq">FAQ</a>
              </p>
            </nav>

            <section id="returns" style={sectionStyle}>
              <h2>Returns, exchanges &amp; RMA</h2>
              <p>
                For U.S. orders, most unused items in their original packaging
                can be returned or exchanged within <strong>30 days of
                delivery</strong>. Items should be unused, unwashed and in
                resellable condition, with tags, seals and any included
                accessories intact.
              </p>

              <Bullets
                items={[
                  <>
                    <strong>Blind boxes and mystery items</strong> are final
                    sale once the factory or tamper-evident seal has been
                    broken or the item has been opened, except when the item
                    is defective or the wrong item was sent.
                  </>,
                  <>
                    <strong>Custom, personalised and made-to-order items</strong>{" "}
                    cannot be returned unless defective or not as described.
                  </>,
                  <>
                    Items marked <strong>“final sale”</strong> on their product
                    page cannot be returned for a change of mind.
                  </>,
                  <>
                    Items damaged through misuse, alteration or normal wear are
                    not eligible.
                  </>,
                ]}
              />

              <p>
                <strong>Defects, damaged items and wrong deliveries.</strong>{" "}
                If an item arrives defective, damaged in transit or incorrect,
                contact us with your order number and photos when reasonably
                possible. We will offer a replacement, repair or refund as
                appropriate, and we bear the{" "}
                <strong>reasonable return shipping cost</strong> for returns
                caused by our error — for example, through a prepaid return
                label or reimbursement of reasonable carrier charges.
              </p>

              <p>
                <strong>Change-of-mind returns.</strong> For returns that are
                not due to our error, the customer is responsible for return
                shipping unless applicable law provides otherwise. Original
                shipping charges may be non-refundable to the extent permitted
                by law. Exchanges are subject to availability.
              </p>

              <p>
                <strong>How the return process works:</strong>
              </p>
              <Bullets
                items={[
                  "Email us before sending anything back with your order number, the items you want to return and the reason.",
                  "Wait for your return merchandise authorisation (RMA) number and the approved return address.",
                  "Pack the items securely in their original packaging and include the order number and RMA details.",
                  "Send the package using the instructions in the RMA email. We inspect returns after arrival and process approved refunds to the original payment method; bank or PayPal processing times vary.",
                ]}
              />

              <p className="notice">
                <strong>Returns require an RMA first.</strong>
                <br />
                Return requests and the return address:{" "}
                <strong>
                  [RETURN ADDRESS / RMA EMAIL — TO BE CONFIRMED]
                </strong>
                <br />
                Please do not send orders to any address that has not been
                provided in an RMA confirmation.
              </p>

              <p>
                Consumers in the EU, EEA or United Kingdom may additionally
                have a statutory 14-day withdrawal right described{" "}
                <a href="#eu-uk">below</a>; nothing in this section limits
                mandatory consumer or warranty rights.
              </p>
            </section>

            <section id="shipping" style={sectionStyle}>
              <h2>Shipping &amp; delivery</h2>
              <p>
                <strong>Processing and handling times vary by product.</strong>{" "}
                The current handling time, pre-order date or estimated ship-by
                date is shown on each product page. For pre-orders, the date
                shown on the product page at the time of purchase is our best
                current estimate and forms part of the order information.
              </p>
              <p>
                Shipping methods, carriers, rates and delivery estimates are
                shown at checkout where available. Unless we explicitly promise
                a guaranteed date, delivery estimates are estimates and do not
                include customs processing or carrier delays outside our
                control.
              </p>

              <p>
                <strong>If an order will be late.</strong> In the style of the
                U.S. FTC Mail, Internet, or Telephone Order Merchandise Rule, if
                we cannot ship within the time stated when you ordered — or, if
                no time was stated, within a reasonable period (generally 30
                days under the Rule) — we will notify you of the revised
                timeframe and your choices. You may:
              </p>
              <Bullets
                items={[
                  "Agree to wait for the revised shipping date; or",
                  "Cancel the delayed or unshipped part of your order and receive a prompt refund to your original payment method.",
                ]}
              />
              <p>
                If a pre-order date changes materially, we will contact you with
                the new estimate and the same choice to wait or cancel for a
                refund. Once an order has shipped, carrier tracking is provided
                where the carrier offers it.
              </p>
              <p>
                International orders may also be affected by duties and customs
                processing — see <a href="#customs">Customs &amp; duties</a>.
              </p>
            </section>

            <section id="tax" style={sectionStyle}>
              <h2>Sales tax</h2>
              <p>
                Where applicable, sales tax is calculated at checkout through
                TaxJar. Tax is based on the delivery address, the items in the
                order and applicable product tax rules. The final tax amount
                and, where shown, the tax rate or jurisdiction are displayed on
                the checkout page before payment is confirmed.
              </p>
              <p>
                States have different economic-nexus thresholds and
                registration rules, often based on sales volume, transaction
                count or both. Whether Lemonlacepen has a collection or
                registration obligation in a particular state depends on our
                sales and activities. The information on this page is general
                and is not tax advice; please consult a qualified state and
                local tax professional about your own obligations or exempt
                purchases.
              </p>
            </section>

            <section id="customs" style={sectionStyle}>
              <h2>International orders, duties &amp; customs</h2>
              <p>
                Some orders are shipped from facilities outside the United
                States. For shipments crossing a customs border — including
                orders delivered outside the U.S. and certain international
                shipments entering the U.S. — import duties, customs fees,
                import value-added tax (VAT), goods and services tax (GST),
                brokerage or other local charges may apply.
              </p>
              <p>
                Unless duties and taxes are shown and collected at checkout
                (for example, under a delivered-duty-paid option), these charges
                are determined by the destination country and are the{" "}
                <strong>buyer’s responsibility</strong>. The carrier or customs
                authority may collect payment before delivery. We cannot
                estimate foreign duties or tax thresholds reliably, and customs
                processing can cause delays beyond the delivery estimate shown
                at checkout. Please check your local import rules before
                ordering.
              </p>
              <p>
                Refused packages because customs charges were not paid may be
                treated as abandoned or returned by the carrier; any recovery,
                return shipping or disposal costs charged to us may be deducted
                from a refund to the extent permitted by law.
              </p>
            </section>

            <section id="origin-safety" style={sectionStyle}>
              <h2>Country of origin, materials &amp; safety</h2>

              <p>
                <strong>Country of origin.</strong> The origin for a specific
                item is stated on its product page and/or on the product, tag or
                retail packaging marking. Unless a product listing states
                otherwise, our goods are typically manufactured in{" "}
                <strong>China</strong>. In the United States, 19 U.S.C. §1304
                generally requires articles of foreign origin imported into the
                U.S. to be marked to indicate their country of origin to the
                ultimate purchaser. The physical marking and the product listing
                are the authoritative sources for that item.
              </p>

              <p>
                <strong>Materials.</strong> Material composition, dimensions and
                weight are listed on applicable product pages and may also
                appear on labels or packaging. Colours and textures can vary
                slightly between batches and screens.
              </p>

              <p>
                <strong>Safety warnings.</strong> Our stationery, accessories,
                collectibles and blind-box items may contain small parts and
                other functional elements that require care:
              </p>
              <Bullets
                items={[
                  <>
                    <strong>Small parts / choking hazard:</strong> blind boxes,
                    charms, beads, caps and detachable pieces are generally not
                    intended for young children. Follow the age grading and
                    warning on the product page and packaging.
                  </>,
                  <>
                    <strong>Magnets:</strong> where an item contains magnets,
                    keep loose or damaged magnets away from children and
                    implanted medical devices. Swallowed or attracted magnets
                    can cause serious internal injury; seek immediate medical
                    attention if ingestion is suspected.
                  </>,
                  <>
                    <strong>Sharp points or edges:</strong> pens, tools, pins,
                    blades and metal components may have functional sharp
                    points. Use as intended and store safely.
                  </>,
                  <>
                    Stop using an item if it cracks, sheds small parts or is
                    otherwise damaged, and supervise children where a product is
                    intended for use with supervision.
                  </>,
                ]}
              />
              <p>
                Where a product is a children’s product under the U.S. Consumer
                Product Safety Improvement Act (CPSIA), it carries applicable
                tracking information (such as manufacturer, production location
                and date, and batch information) and is supported by required
                testing and certification. General-use stationery and
                collectibles are not necessarily children’s products; each
                item’s intended age group is stated on its listing.
              </p>
            </section>

            <section id="care" style={sectionStyle}>
              <h2>Care guide</h2>
              <p>
                Fabric trims: hand wash cold with a mild detergent, press on the
                reverse while slightly damp, never tumble dry. Lace softens with
                wear — this is intended.
              </p>
              <p>
                Paper: keep away from sustained humidity and direct sun. A
                fountain pen, a gel pen and a pencil are all welcome; alcohol
                markers may show through.
              </p>
            </section>

            <section id="privacy" style={sectionStyle}>
              <h2>Privacy &amp; California rights (CCPA/CPRA)</h2>
              <p>
                We collect the information needed to run an order: your name,
                shipping and billing details, email address, phone number where
                provided, the items ordered and order totals. To calculate and
                collect payment and tax, information is shared with service
                providers such as PayPal (payments) and TaxJar (tax calculation
                based on address, items and amounts). Carriers receive delivery
                details. Payments are processed by PayPal; we do not store full
                card numbers on our own systems.
              </p>
              <p>
                If you join Studio Notes or place an order, we also store your
                email and communication preferences. Support correspondence and
                order history are kept so we can help with returns, warranty
                questions and disputes.
              </p>

              <p>
                <strong>California residents</strong> have rights under the
                CCPA/CPRA, subject to verification and legal exceptions:
              </p>
              <Bullets
                items={[
                  <>
                    <strong>Know and access:</strong> request the categories and
                    specific pieces of personal information we collect, use and
                    disclose.
                  </>,
                  <>
                    <strong>Delete:</strong> request deletion of personal
                    information we hold, subject to records we must retain for
                    legal, tax, accounting, security or dispute purposes.
                  </>,
                  <>
                    <strong>Correct:</strong> ask us to correct inaccurate
                    personal information.
                  </>,
                  <>
                    <strong>Opt out of sale or sharing:</strong> direct us not to
                    sell or share personal information for cross-context
                    behavioural advertising, and to limit the use of sensitive
                    personal information where applicable.
                  </>,
                  <>
                    <strong>Non-discrimination:</strong> we will not
                    discriminate against you for exercising these rights, except
                    as permitted by law.
                  </>,
                ]}
              />
              <p>
                We do not currently sell personal information, and we do not
                currently share it for cross-context behavioural advertising. If
                that changes, this notice will be updated and the required
                opt-out mechanism will be provided before the change takes
                effect.
              </p>
              <p>
                To make a request, contact{" "}
                <strong>[SUPPORT EMAIL]</strong> or{" "}
                <a href="mailto:info@lemonlacepen.com">info@lemonlacepen.com</a>.
                We may need to verify your identity and can decline or narrow a
                request where an exemption applies. Authorised agents may act
                on your behalf with proof of authorisation.
              </p>

              <p>
                <strong>Retention.</strong> We keep personal information for as
                long as needed to fulfil orders and provide support, resolve
                claims and chargebacks, prevent fraud, and meet tax, accounting,
                shipping and other legal obligations. Retention periods vary by
                record type and jurisdiction; no single universal period
                applies. Marketing preferences are retained until you
                unsubscribe or request deletion, and order records may be
                retained longer where required for legal or financial
                obligations.
              </p>

              <p>
                <strong>Service providers and location.</strong> Your
                information may be processed by payment, tax, shipping, email
                and hosting providers in the United States and other countries,
                under contracts that limit their use of the data. Cross-border
                transfers are subject to applicable law.
              </p>
            </section>

            <section id="marketing" style={sectionStyle}>
              <h2>Marketing emails &amp; CAN-SPAM</h2>
              <p>
                Marketing emails include a clear way to opt out — currently an
                unsubscribe link or reply instructions — and we honour
                unsubscribe requests within the period required by U.S. CAN-SPAM
                rules (generally 10 business days). You will still receive
                transactional emails about orders, shipping and support
                requests.
              </p>
              <p>Every commercial email must include a valid physical postal address:</p>
              <p className="notice">
                <strong>
                  [COMPANY POSTAL ADDRESS — TO BE CONFIRMED]
                </strong>
                <br />
                This postal address must be confirmed before marketing emails
                are sent at scale.
              </p>
            </section>

            <section id="cookies" style={sectionStyle}>
              <h2>Cookies &amp; local storage</h2>
              <p>
                The site uses essential storage to keep your shopping bag,
                remember your cookie choice and support checkout security. The
                cookie notice lets you choose essential-only or optional
                analytics; optional analytics or advertising technologies are
                loaded only according to that choice.
              </p>
              <p>
                Payment providers such as PayPal may set their own cookies
                during checkout. You can clear cookies and site storage through
                your browser settings; clearing the cookie-choice value may make
                the notice appear again.
              </p>
            </section>

            <section id="eu-uk" style={sectionStyle}>
              <h2>EU/UK statutory withdrawal right</h2>
              <p>
                If you are a <strong>consumer in the European Economic Area
                (EEA) or the United Kingdom</strong>, you generally have 14 days
                to withdraw from a distance contract, without giving a reason.
                The withdrawal period ends 14 days after you — or a third party
                you name, other than the carrier — take physical possession of
                the goods. For an order covering multiple items delivered
                separately, the period runs from receipt of the last item.
              </p>
              <p>
                To exercise the right, send a clear withdrawal statement before
                the deadline to <strong>[SUPPORT EMAIL]</strong> or the contact
                address below. We will acknowledge receipt and reimburse
                payments received for the order (including standard outbound
                delivery costs, where required by law) without undue delay, and
                no later than 14 days after we are informed of the decision or
                receive proof of return, as applicable. Refunds use the same
                payment method unless you agree otherwise.
              </p>
              <p>
                Where permitted by law, direct return costs may be borne by the
                consumer if we informed you of this before purchase. If goods
                are returned used beyond what is necessary to establish their
                nature, characteristics and functioning, we may deduct
                diminution in value to the extent allowed by mandatory law.
              </p>

              <p>
                <strong>Exceptions.</strong> The withdrawal right does not apply
                or may be lost in the following cases, to the extent permitted
                by mandatory consumer law:
              </p>
              <Bullets
                items={[
                  "Goods made to the consumer’s specifications or clearly personalised, such as custom or made-to-order pieces.",
                  "Sealed goods not suitable for return for health-protection or hygiene reasons, once unsealed after delivery.",
                  "Sealed audio, video or computer software where the seal has been broken.",
                  "Digital content not supplied on a tangible medium once performance began with the consumer’s prior express consent and acknowledgement that the withdrawal right would be lost.",
                  "Sealed blind boxes or mystery items whose factory or tamper-evident seal has been opened, where the nature of the goods and applicable law allow this exception.",
                ]}
              />
              <p>
                These exceptions do not affect mandatory rights for defective,
                damaged or incorrectly described goods, including statutory
                conformity remedies under EU/UK consumer law. If you are outside
                the EEA/UK, the U.S. returns policy above applies unless mandatory
                local law gives you additional rights.
              </p>
              <p>
                Our legal trader name, address and email for EU/UK notices are
                listed in <a href="#contact">Contact &amp; imprint</a>. Until the
                operator confirms those details, the trader information on this
                page remains incomplete and must not be treated as a valid
                service address.
              </p>
            </section>

            <section id="terms" style={sectionStyle}>
              <h2>Terms of sale</h2>
              <p>
                <strong>Orders and pricing.</strong> Prices are shown in U.S.
                dollars. Product descriptions, availability and dates are
                subject to confirmation. Your checkout submission is an offer to
                buy; a contract is formed when payment is authorised and we
                confirm or ship the order, subject to stock and verification. If
                a price, product or availability error is identified after an
                order is placed, we may cancel the affected item or order and
                refund amounts paid.
              </p>
              <p>
                <strong>Payment.</strong> Payments are processed through the
                methods shown at checkout (including PayPal). Sales tax and
                shipping are shown separately before confirmation where
                applicable. Title and risk pass according to applicable law;
                risk of loss for consumer deliveries generally passes when you
                receive the goods.
              </p>
              <p>
                <strong>Intellectual property.</strong> All site text, images,
                artwork, logos, designs and product photography are owned by{" "}
                <strong>[LEGAL ENTITY NAME]</strong> / Lemonlacepen or its
                licensors and may not be copied or used without permission,
                except as allowed by law.
              </p>
              <p>
                <strong>Limitation of liability.</strong> These terms are a
                general template. To the extent permitted by law, we are not
                liable for indirect or consequential losses, or for delays
                caused by carriers, customs or events outside our reasonable
                control. Nothing in these terms excludes or limits liability
                that cannot be excluded under mandatory law — including for
                fraud, personal injury caused by negligence, defective products
                or a consumer’s statutory remedies.
              </p>
              <p>
                <strong>Governing law and disputes.</strong> The governing law
                and venue for the operating entity must be confirmed based on
                its actual formation and location:{" "}
                <strong>[GOVERNING LAW / VENUE — TO BE CONFIRMED]</strong>.
                Consumers may still bring claims in the courts of their habitual
                residence and rely on mandatory local consumer protection rules.
                Before formal proceedings, we encourage customers to contact us
                so we can try to resolve the issue directly.
              </p>
              <p>
                <strong>Severability.</strong> If any provision is held
                unenforceable, the remaining provisions remain in effect, and
                unenforceable language will be interpreted to the closest
                enforceable result permitted by law.
              </p>
            </section>

            <section id="faq" style={sectionStyle}>
              <h2>FAQ</h2>
              <p>
                <strong>Where do you ship?</strong> Destinations, methods and
                rates are shown at checkout. We currently serve the United
                States and selected international destinations, including Canada,
                the United Kingdom, Australia, New Zealand and EU/EEA countries.
                See <a href="#customs">Customs &amp; duties</a> for cross-border
                charges.
              </p>
              <p>
                <strong>Can I return an opened blind box or a personalised
                item?</strong> These items are generally final sale once opened
                or made to order, except when defective or incorrect. Full rules
                are in <a href="#returns">Returns &amp; exchanges</a>; EEA/UK
                consumers may have additional statutory rights described{" "}
                <a href="#eu-uk">here</a>.
              </p>
              <p>
                <strong>Will I pay sales tax or import duties?</strong> Where
                applicable, U.S. sales tax is calculated at checkout through
                TaxJar. International duties and customs fees may be collected by
                the carrier or customs authority — see{" "}
                <a href="#tax">Sales tax</a> and{" "}
                <a href="#customs">Customs &amp; duties</a>.
              </p>
              <p>
                <strong>When will my pre-order ship?</strong> The estimated date
                is listed on the product page. If it changes materially, we will
                notify you and offer the choice to wait or cancel for a refund.
              </p>
            </section>

            <section id="contact" style={sectionStyle}>
              <h2 id="imprint" style={{ scrollMarginTop: "96px" }}>
                Contact, legal entity &amp; imprint
              </h2>
              <p>
                <strong>Legal entity:</strong>{" "}
                <strong>[LEGAL ENTITY NAME]</strong>
                <br />
                Doing business as Lemonlacepen. The registered name, formation
                location and tax identification (such as an EIN or equivalent)
                will be added once confirmed: [EIN / TAX ID — IF APPLICABLE].
              </p>
              <p>
                <strong>Customer support:</strong>{" "}
                <strong>[SUPPORT EMAIL]</strong>
                <br />
                Until the support address is confirmed, you can also write to{" "}
                <a href="mailto:info@lemonlacepen.com">
                  info@lemonlacepen.com
                </a>
                .
              </p>
              <p>
                <strong>Postal address:</strong>{" "}
                <strong>[COMPANY POSTAL ADDRESS — TO BE CONFIRMED]</strong>
              </p>
              <p>
                <strong>Returns and RMA:</strong>{" "}
                <strong>
                  [RETURN ADDRESS / RMA EMAIL — TO BE CONFIRMED]
                </strong>
              </p>
              <p>
                Responsible for page content: [NAME — TO BE CONFIRMED]. EU/UK
                trader and notice details will be completed with the verified
                entity name, address and email before launch.
              </p>
              <p style={{ fontSize: "0.78rem", marginTop: 18 }}>
                General information only; not legal advice. Consumer protection
                laws vary by state and country and should be reviewed with a
                qualified professional before launch.
              </p>
            </section>
          </div>
        </div>
      </section>
    </>
  );
}
