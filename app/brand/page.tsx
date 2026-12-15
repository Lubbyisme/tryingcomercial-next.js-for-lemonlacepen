import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "The house",
  description:
    "Lemonlacepen is a small European atelier making fabric-trimmed stationery in pink, lace and cream paper. Read the story behind the name.",
};

const NAME = [
  {
    title: (
      <>
        <em>Lemon</em>
      </>
    ),
    text: "For the light. A yellow that appears once — in the lining of a pouch, the tail of a ribbon. Pink needs one colour that argues with it, or it turns flat.",
  },
  {
    title: (
      <>
        <em>Lace</em>
      </>
    ),
    text: "For the discipline. A metre of cotton lace is architecture at a smaller scale: repetition, symmetry, and a hem that has to be perfect because it is the part you touch.",
  },
  {
    title: <>Pen</>,
    text: "For the end of the chain. Everything we make points at a blank page. If an object does not make you want to write in it, we do not make it.",
  },
];

const VALUES = [
  {
    title: "Small batch",
    lead: "Runs of a few hundred, not a few thousand.",
    text: "When a colour reads wrong we correct it before it ships, not after a season. Nothing is produced in quantities that force us to sell it anyway.",
  },
  {
    title: "Made in the EU",
    lead: "Fabric, printing and finishing inside the European Union.",
    text: "We can visit every workshop, answer to European consumer law, and keep the delivery times that make a small brand feel reliable.",
  },
  {
    title: "No plastic",
    lead: "Tissue, ribbon, recycled board.",
    text: "The parcel is part of the gift, not the waste that arrives before it. No polybags, no shrink wrap, no plastic void fill.",
  },
  {
    title: "Repairable",
    lead: "Loose trim, worn ribbon, a cover that lost its shape.",
    text: "We re-stitch or replace and keep the spare parts, because a writing habit is a long relationship with the same few objects.",
  },
  {
    title: "Honest dimensions",
    lead: "Measured from the object, not from the artwork.",
    text: "Every dimension in millimetres, every paper weight in gsm. If a cover fits an A5 notebook, it says A5 and means it.",
  },
];

const PALETTE = [
  { name: "Lace Blush", hex: "#F8E7EA" },
  { name: "Peony", hex: "#E0A4B4" },
  { name: "Rose Ink", hex: "#8C4055" },
  { name: "Deep Plum", hex: "#33202A" },
  { name: "Linen Cream", hex: "#FCF7F2" },
  { name: "Pistachio", hex: "#C9D3BF" },
  { name: "Lemon Wash", hex: "#F5EBBE" },
  { name: "Graphite", hex: "#2A2226" },
];

export default function BrandPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container page-hero__grid">
          <div>
            <p className="eyebrow">The house</p>
            <h1 className="h1" style={{ marginTop: 20 }}>
              A name made of
              <br />
              three <em style={{ fontStyle: "italic", color: "var(--rose)" }}>things</em>.
            </h1>
          </div>
          <p className="lede">
            Lemonlacepen is a small European atelier making fabric-trimmed
            stationery and the objects that keep it company — in pink, lace and
            cream paper, for women who treat a writing habit as part of how they
            live rather than a task they owe someone.
          </p>
        </div>
      </section>

      {/* 名字由来 */}
      <section className="section" style={{ paddingBottom: 0 }}>
        <div className="container">
          <Reveal>
            <div className="name">
              {NAME.map((part, index) => (
                <div className="name__part" key={index}>
                  <span className="material__no">0{index + 1}</span>
                  <h3 style={{ marginTop: 16 }}>{part.title}</h3>
                  <p>{part.text}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* 缘起 */}
      <section className="section">
        <div className="container">
          <div className="split">
            <Reveal>
              <div>
                <p className="eyebrow">How it started</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  A leftover length
                  <br />
                  of eyelet.
                </h2>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="split__body">
                <p>
                  The first prototype was a mistake that stayed. A length of
                  cotton eyelet left over from a dress, pinned to the cover of a
                  cheap notebook because the notebook was too plain to be
                  photographed. In a room of samples, it was the only object that
                  looked finished.
                </p>
                <p className="pull">
                  A notebook is not stationery. It is the room you keep your
                  thinking in.
                </p>
                <p>
                  We still work the same way: from the cloth and the paper
                  outwards, not from a product category inwards. If a fabric
                  cannot survive being folded into a pocket every day it does not
                  become a cover. If a paper cannot take a fountain pen it does
                  not become a page.
                </p>
                <p>
                  Nothing is designed to be photographed once. The pieces are
                  built to be used until the lace softens, then kept because of
                  it — which is why we spend our time on hems, ribbons and
                  stitching that no one sees in the first photograph.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 原则 */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <Reveal>
            <p className="eyebrow">How we work</p>
            <h2 className="h2" style={{ margin: "18px 0 clamp(30px, 4vw, 48px)" }}>
              Five rules we do not
              <br />
              negotiate with.
            </h2>
          </Reveal>
          <div className="values">
            {VALUES.map((value, index) => (
              <Reveal key={value.title} delay={index * 70}>
                <div className="value">
                  <h3 className="value__title">{value.title}</h3>
                  <p style={{ color: "var(--ink)" }}>{value.lead}</p>
                  <p>{value.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 材质 */}
      <section className="section" id="materials" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="split">
            <Reveal>
              <div>
                <p className="eyebrow">Materials</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  Two materials
                  <br />
                  that should not
                  <br />
                  work together.
                </h2>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="split__body">
                <p>
                  Lace is soft, light-sensitive and slightly impractical. Paper is
                  rigid, dry and allergic to water. Everything we make lives in
                  the seam between them, which is also where the design problem
                  is: how to attach something delicate to something that gets
                  thrown in a bag.
                </p>
                <p>
                  The answer is construction, not glue. Trim is stitched and
                  bound rather than fused, so it can be repaired instead of
                  replaced. Linings are cut from the same washed cotton as the
                  shell, so a cover keeps its shape when the notebook is thick.
                  Ribbons are long enough to mark a page twice, because a marker
                  that falls out is not a marker.
                </p>
                <div className="materials" style={{ marginTop: 28 }}>
                  <div className="material">
                    <span className="material__no">01</span>
                    <h3 className="h3 material__title">Cotton eyelet</h3>
                    <p>
                      Broderie anglaise, 100% cotton, washed before cutting so it
                      does not shrink away from the hem after a season.
                    </p>
                  </div>
                  <div className="material">
                    <span className="material__no">02</span>
                    <h3 className="h3 material__title">Cream 100 gsm</h3>
                    <p>
                      Uncoated, acid-free, faintly warm. Tested with wet nibs and
                      gel pens; no bleed-through at normal pressure.
                    </p>
                  </div>
                  <div className="material">
                    <span className="material__no">03</span>
                    <h3 className="h3 material__title">Pearl & ribbon</h3>
                    <p>
                      A single freshwater-look button, double-faced satin ribbon,
                      brass hardware where hardware is needed at all.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 视觉识别 */}
      <section className="section" style={{ background: "rgba(248,231,234,.35)" }}>
        <div className="container">
          <Reveal>
            <p className="eyebrow">Visual identity</p>
            <h2 className="h2" style={{ margin: "18px 0 clamp(30px, 4vw, 48px)" }}>
              The palette the collection
              <br />
              is built from.
            </h2>
          </Reveal>

          <div className="identity">
            <Reveal>
              <div className="swatches">
                {PALETTE.map((color) => (
                  <div className="swatch" key={color.hex}>
                    <div
                      className="swatch__chip"
                      style={{
                        background: color.hex,
                        border: "1px solid rgba(42,34,38,.08)",
                      }}
                    />
                    <div className="swatch__name">
                      <span>{color.name}</span>
                      <span className="swatch__hex">{color.hex}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={110}>
              <div>
                <div className="specimen">
                  <div className="specimen__row">
                    <span className="specimen__label">Display</span>
                    <span className="specimen__display">Cormorant</span>
                  </div>
                  <div className="specimen__row">
                    <span className="specimen__label">Italic</span>
                    <span className="specimen__display" style={{ fontStyle: "italic" }}>
                      peony, ribbon, page
                    </span>
                  </div>
                  <div className="specimen__row">
                    <span className="specimen__label">Text</span>
                    <span className="specimen__sans">Jost · 300</span>
                  </div>
                  <div className="specimen__row">
                    <span className="specimen__label">Labels</span>
                    <span
                      className="specimen__sans"
                      style={{ fontSize: "10px", letterSpacing: ".3em" }}
                    >
                      small batch
                    </span>
                  </div>
                </div>
                <p className="body-sm" style={{ marginTop: 20 }}>
                  A high-contrast serif carries the romance; a geometric sans keeps
                  the sizing, care and legal information plain. The lace hem — a
                  repeated scallop with a single dot — is the only decorative
                  device in the system, and it always sits at a transition: the
                  edge of a section, the top of a parcel, the bottom of a page.
                </p>
                <div style={{ marginTop: 28 }}>
                  <Link href="/lookbook" className="btn btn--rose">
                    See it applied
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 客群 */}
      <section className="section">
        <div className="container">
          <div className="split">
            <Reveal>
              <div>
                <p className="eyebrow">Who it is for</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  She already has
                  <br />
                  a notebook.
                </h2>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="split__body">
                <p>
                  She writes in it most mornings and photographs the spread
                  occasionally. She knows which pen she likes and has opinions
                  about paper weight. Her desk is part of her interior, and her
                  stationery has to survive being seen.
                </p>
                <p>
                  She is not looking for a productivity system. She is looking for
                  an object that matches the care she already puts into her
                  clothes, her apartment and the small rituals she keeps to
                  herself — and that can be given to a friend without explanation.
                </p>
                <p>
                  Our job is narrow on purpose: make the cover, the pouch and the
                  ribbon at the level of a garment, and let the writing stay hers.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="notes">
        <div className="lace-edge lace-edge--flip" aria-hidden="true" />
        <div className="notes__inner">
          <p className="eyebrow eyebrow--plain" style={{ justifyContent: "center" }}>
            Studio notes
          </p>
          <h2 className="h2 notes__title">Follow the first collection.</h2>
          <p className="lede" style={{ margin: "0 auto", textAlign: "center" }}>
            Four notes a year while the house is being built — atelier notes,
            fabric decisions, and first access.
          </p>
          <div style={{ marginTop: 30 }}>
            <Link href="/#notes" className="btn btn--solid">
              Join Studio Notes
            </Link>
          </div>
        </div>
        <div className="lace-edge" aria-hidden="true" />
      </section>
    </>
  );
}
