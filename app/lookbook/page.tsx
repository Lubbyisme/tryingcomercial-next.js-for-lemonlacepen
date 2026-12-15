import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/Reveal";

export const metadata: Metadata = {
  title: "Visual world",
  description:
    "Three aesthetic directions behind Lemonlacepen: Lace & Ritual, Pink Study and Quiet Kawaii — the surfaces the first collection is built from.",
};

const CHAPTERS = [
  {
    id: "lace-ritual",
    no: "World 01",
    title: "Lace & Ritual",
    lede: "Cream, eyelet, and the first hour of the day.",
    body: [
      "This is the quiet end of the palette: linen-white surfaces, a hem of cotton lace, a page that stays blank until you are ready for it. Nothing here competes with handwriting.",
      "The objects are made to be used slowly — a cover that softens with handling, a ribbon that holds your place for a week, an edge that stays flat because the trim is stitched rather than fused.",
    ],
    plates: [
      { art: "art--eyelet", tag: "Eyelet, natural" },
      { art: "art--paper", tag: "Cream stock" },
    ],
    palette: ["#FCF7F2", "#F8E7EA", "#E0A4B4", "#8C4055"],
    flip: false,
  },
  {
    id: "pink-study",
    no: "World 02",
    title: "Pink Study",
    lede: "The desk as a still life.",
    body: [
      "Peony satin, a deeper rose for contrast, ribbon that behaves like a prop. This world is for the woman who photographs her spread before she writes in it — and is not embarrassed about that.",
      "Pink is treated as a material rather than a mood: three tones in one object, always anchored by cream so it reads as considered instead of sweet.",
    ],
    plates: [
      { art: "art--pleat", tag: "Pleated peony" },
      { art: "art--ribbon", tag: "Ribbon & lemon" },
    ],
    palette: ["#F3D3DA", "#E0A4B4", "#B4637A", "#632B3D"],
    flip: true,
  },
  {
    id: "quiet-kawaii",
    no: "World 03",
    title: "Quiet Kawaii",
    lede: "Kawaii without borrowed mascots.",
    body: [
      "Every character is drawn in-house — a small cat with a ribbon collar, a lemon with a face — and printed at a size that reads as a charm rather than a cartoon.",
      "Pastel, but not childish: pistachio and lemon keep the pink from turning sweet, and the motifs sit on the inside of a cover more often than the outside.",
    ],
    plates: [
      { art: "art--lemon", tag: "Lemon & pistachio" },
      { art: "art--ribbon", tag: "Charm scale" },
    ],
    palette: ["#F5EBBE", "#C9D3BF", "#F8E7EA", "#E0A4B4"],
    flip: false,
  },
];

export default function LookbookPage() {
  return (
    <>
      <section className="page-hero">
        <div className="container page-hero__grid">
          <div>
            <p className="eyebrow">Visual world</p>
            <h1 className="h1" style={{ marginTop: 20 }}>
              Three rooms,
              <br />
              one <em style={{ fontStyle: "italic", color: "var(--rose)" }}>palette</em>.
            </h1>
          </div>
          <p className="lede">
            The collection is being built from three aesthetic directions. Each
            has its own light, its own pink, and its own reason to sit on a desk.
            These are the studies — the objects follow.
          </p>
        </div>
      </section>

      {CHAPTERS.map((chapter) => (
        <section
          className={`chapter${chapter.flip ? " chapter--flip" : ""}`}
          id={chapter.id}
          key={chapter.id}
        >
          <div className="container chapter__grid">
            <div className="chapter__plates">
              {chapter.plates.map((plate) => (
                <div className={`art grain ${plate.art}`} key={plate.tag}>
                  <span className="art__tag">{plate.tag}</span>
                </div>
              ))}
            </div>

            <Reveal>
              <div className="chapter__body">
                <p className="eyebrow">{chapter.no}</p>
                <h2 className="h2">{chapter.title}</h2>
                <p style={{ color: "var(--ink)", fontSize: "1.02rem" }}>
                  {chapter.lede}
                </p>
                {chapter.body.map((paragraph) => (
                  <p key={paragraph.slice(0, 24)}>{paragraph}</p>
                ))}
                <div className="chapter__palette" aria-label="Palette">
                  {chapter.palette.map((color) => (
                    <span
                      key={color}
                      style={{ background: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      ))}

      {/* 夜幕收尾 */}
      <section className="chapter" style={{ background: "rgba(51,32,42,.03)" }}>
        <div className="container chapter__grid">
          <div className="chapter__plates" style={{ gridTemplateColumns: "1fr" }}>
            <div className="art grain art--dusk">
              <span className="art__tag">Night page</span>
            </div>
          </div>
          <Reveal>
            <div className="chapter__body">
              <p className="eyebrow">World 04 — in development</p>
              <h2 className="h2">Night pages</h2>
              <p style={{ color: "var(--ink)", fontSize: "1.02rem" }}>
                Deep plum, brass, a darker ribbon.
              </p>
              <p>
                The fourth direction is for the last twenty minutes of the day:
                low light, a heavier cover, ink that reads black until you hold it
                to a lamp. It is the one we are still arguing about — which is
                usually a good sign.
              </p>
              <div className="chapter__palette" aria-label="Palette">
                {["#33202A", "#632B3D", "#A9607A", "#E6B6C2"].map((color) => (
                  <span key={color} style={{ background: color }} title={color} />
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <p className="eyebrow eyebrow--plain" style={{ justifyContent: "center" }}>
              Next
            </p>
            <h2 className="h2" style={{ margin: "18px auto 18px", maxWidth: "20ch" }}>
              The first collection is in preparation.
            </h2>
            <p className="lede" style={{ margin: "0 auto 30px", textAlign: "center" }}>
              Covers, pouches and the small objects in between — released in small
              runs, one world at a time.
            </p>
            <div
              style={{
                display: "flex",
                gap: 16,
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <Link href="/#notes" className="btn btn--solid">
                Join Studio Notes
              </Link>
              <Link href="/brand" className="btn">
                About the house
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
