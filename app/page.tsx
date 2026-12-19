import Link from "next/link";
import Reveal from "@/components/Reveal";
import NotesForm from "@/components/NotesForm";
import ProductCard from "@/components/ProductCard";
import { listCatalog } from "@/lib/product-repository";

export const dynamic = "force-dynamic";

const MARQUEE = [
  "Cotton lace",
  "Washed linen",
  "Cream 100 gsm paper",
  "Ribbon & pearl button",
  "Small batch",
  "Made to order",
];

const MATERIALS = [
  {
    no: "01",
    title: "Cloth",
    text: "Cotton eyelet and washed linen, cut on the bias so the fabric falls instead of sitting flat against the table.",
  },
  {
    no: "02",
    title: "Paper",
    text: "Cream 100 gsm stock, tested with a wet nib. It takes ink without feathering and does not yellow under a desk lamp.",
  },
  {
    no: "03",
    title: "Detail",
    text: "A single pearl button, piqué dots, a ribbon long enough to mark a page twice. Quiet enough that only the person holding it notices.",
  },
];

const WORLDS = [
  {
    title: "Lace & Ritual",
    art: "art--eyelet",
    tag: "Eyelet · cream",
    note: "Cream, eyelet, morning pages. For the six o’clock page and the Sunday reset.",
    href: "/lookbook#lace-ritual",
  },
  {
    title: "Pink Study",
    art: "art--pleat",
    tag: "Peony · satin",
    note: "Peony, ribbon, a desk treated as a still life. For desks that are also mood boards.",
    href: "/lookbook#pink-study",
  },
  {
    title: "Quiet Kawaii",
    art: "art--ribbon",
    tag: "Pastel · lemon",
    note: "Small charms and original cat characters drawn in-house — kawaii without borrowed mascots.",
    href: "/lookbook#quiet-kawaii",
  },
];

const RITUAL = [
  {
    no: "01",
    title: "The morning page",
    text: "Three lines before the phone. The cover is the only thing on the desk that is not a screen.",
  },
  {
    no: "02",
    title: "The weekly spread",
    text: "Sunday evening, one spread, one cup. We set the margins first and the grids second.",
  },
  {
    no: "03",
    title: "The gift",
    text: "Tissue, ribbon, no plastic. Made to be given to someone who still writes things down.",
  },
];

export default async function HomePage() {
  const products = await listCatalog();
  const featured = products.filter((product) => product.featured).slice(0, 3);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__copy">
            <p className="eyebrow">Small-batch atelier · Made to order</p>
            <h1 className="h1 hero__title">
              Lace,
              <br />
              held to <em>paper</em>.
            </h1>
            <p className="lede hero__lede">
              Lemonlacepen makes fabric-trimmed stationery and small daily objects
              for women who plan their days the way they style their outfits.
            </p>
            <div className="hero__actions">
              <Link href="/shop" className="btn btn--solid">
                Shop the collection
              </Link>
              <Link href="/brand" className="link-underline">
                The house story
              </Link>
            </div>
            <p className="hero__note">First collection in preparation</p>
          </div>

          <div className="hero__figure">
            <div className="arch grain">
              <div className="art art--pleat">
                <span className="art__tag">Study 01 — peony silk</span>
              </div>
              <div className="arch__inset" />
              <div className="arch__frame" />
            </div>

            <svg className="hero__badge" viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <path
                  id="seal-path"
                  d="M100,100 m-76,0 a76,76 0 1,1 152,0 a76,76 0 1,1 -152,0"
                />
              </defs>
              <circle
                cx="100"
                cy="100"
                r="94"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.28"
              />
              <text>
                <textPath href="#seal-path" startOffset="0">
                  Small batch · Lace-trimmed · Made to order ·
                </textPath>
              </text>
              <text x="100" y="113" textAnchor="middle" className="seal-mono">
                LL
              </text>
            </svg>

            <p className="hero__caption">Cotton eyelet over pleated silk · detail</p>
          </div>
        </div>
      </section>

      {/* ---------- 跑马灯 ---------- */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee__track">
          {[...MARQUEE, ...MARQUEE].map((item, index) => (
            <span className="marquee__item" key={`${item}-${index}`}>
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* ---------- 品牌叙述 ---------- */}
      <section className="section" id="house">
        <div className="container">
          <Reveal>
            <div className="house">
              <div>
                <p className="eyebrow">The house</p>
                <blockquote className="house__quote" style={{ marginTop: 22 }}>
                  We make soft objects for <em>hard-working</em> days.
                </blockquote>
              </div>
              <div className="house__body">
                <p>
                  Lemonlacepen began with a refusal: that the things we touch every
                  day have to be plain in order to be taken seriously. A notebook
                  can feel like a dress. A pen case can be cut from the same cloth
                  as a slip.
                </p>
                <p>
                  So we put lace where it has no business being — along the edge of
                  a cover, down the spine of a pouch, wrapped around the object you
                  reach for before your phone. What comes out behaves like clothing
                  rather than office supply: it has a hem, a weight, a drape.
                </p>
                <Link
                  href="/brand"
                  className="link-underline"
                  style={{ justifySelf: "start", marginTop: 4 }}
                >
                  The whole story
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={120}>
            <div className="materials">
              {MATERIALS.map((item) => (
                <div className="material" key={item.no}>
                  <span className="material__no">{item.no}</span>
                  <h3 className="h3 material__title">{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------- 三个美学世界 ---------- */}
      <section className="section" id="worlds">
        <div className="container">
          <Reveal>
            <div className="worlds__head">
              <div>
                <p className="eyebrow">Three worlds</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  Choose the room
                  <br />
                  your desk lives in.
                </h2>
              </div>
              <Link href="/lookbook" className="link-underline">
                Open the visual world
              </Link>
            </div>
          </Reveal>

          <div className="worlds__grid">
            {WORLDS.map((world, index) => (
              <Reveal key={world.title} delay={index * 110}>
                <Link href={world.href} className="world">
                  <div className="world__art">
                    <div className={`art grain ${world.art}`}>
                      <span className="art__tag">{world.tag}</span>
                    </div>
                  </div>
                  <div className="world__meta">
                    <span className="num">0{index + 1}</span>
                    <h3 className="world__title">{world.title}</h3>
                  </div>
                  <p className="world__note">{world.note}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- 视觉研究 ---------- */}
      <section className="section lookbook">
        <div className="container">
          <Reveal>
            <div className="worlds__head">
              <div>
                <p className="eyebrow">Studies</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  Four materials,
                  <br />
                  one palette.
                </h2>
              </div>
              <p className="body-sm" style={{ maxWidth: "30ch" }}>
                Before the first product exists, the language does. These are the
                surfaces the collection is being built from.
              </p>
            </div>
          </Reveal>

          <div className="lookbook__grid">
            <Reveal>
              <figure className="plate">
                <div className="art grain art--eyelet" />
                <figcaption>
                  <span>Cotton eyelet</span>
                  <span>01</span>
                </figcaption>
              </figure>
            </Reveal>
            <Reveal delay={100}>
              <figure className="plate">
                <div className="art grain art--pleat" />
                <figcaption>
                  <span>Pleated peony silk</span>
                  <span>02</span>
                </figcaption>
              </figure>
            </Reveal>
            <Reveal delay={200}>
              <figure className="plate">
                <div className="art grain art--paper" />
                <figcaption>
                  <span>Cream 100 gsm</span>
                  <span>03</span>
                </figcaption>
              </figure>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- 使用仪式 ---------- */}
      <section className="section">
        <div className="container">
          <div className="ritual">
            <Reveal>
              <div className="ritual__head">
                <p className="eyebrow">The ritual</p>
                <h2 className="h2" style={{ marginTop: 18 }}>
                  Three moments
                  <br />
                  we design for.
                </h2>
                <p className="body-sm" style={{ marginTop: 20, maxWidth: "34ch" }}>
                  Not the whole day. Just the small, repeatable part of it that
                  belongs to you.
                </p>
              </div>
            </Reveal>

            <div className="ritual__list">
              {RITUAL.map((item, index) => (
                <Reveal key={item.no} delay={index * 90}>
                  <div className="ritual__item">
                    <span className="num">{item.no}</span>
                    <div>
                      <h3 className="h3">{item.title}</h3>
                      <p>{item.text}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <Reveal>
              <div className="worlds__head">
                <div>
                  <p className="eyebrow">Selected pieces</p>
                  <h2 className="h2" style={{ marginTop: 18 }}>
                    From the studio shelf.
                  </h2>
                </div>
                <Link href="/shop" className="link-underline">
                  Shop all
                </Link>
              </div>
            </Reveal>
            <div className="product-grid" style={{ marginTop: 34 }}>
              {featured.map((product, index) => (
                <Reveal key={product.id} delay={(index % 3) * 70}>
                  <ProductCard product={product} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Studio Notes ---------- */}
      <section className="notes" id="notes">
        <div className="lace-edge lace-edge--flip" aria-hidden="true" />
        <div className="notes__inner">
          <p className="eyebrow eyebrow--plain" style={{ justifyContent: "center" }}>
            Studio notes
          </p>
          <h2 className="h2 notes__title">
            First access, four times a year.
          </h2>
          <p className="lede" style={{ margin: "0 auto", textAlign: "center" }}>
            Restocks, new categories, and the occasional mistake we decided to
            keep. No daily noise, no discount shouting.
          </p>
          <NotesForm />
          <p className="notes__fine">
            Unsubscribe in one click · We never sell your address
          </p>
        </div>
        <div className="lace-edge" aria-hidden="true" />
      </section>
    </>
  );
}
