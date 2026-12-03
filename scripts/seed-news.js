'use strict';

/**
 * Seed script for `api::newsroom.newsroom` (Single Type, News & Events page),
 * `api::news-item.news-item` (Collection Type, 11 entries), and their Media Library assets.
 *
 * Usage (from project root, after `npm run build`):
 *   node scripts/seed-news.js            # Upload missing media & seed missing entries
 *   node scripts/seed-news.js --force    # Overwrite/update existing entries & publish
 *   node scripts/seed-news.js --export   # Also export newsroom.json & news-items.json
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://vqcapitalpartners.vercel.app';
const SOCIAL_IMAGE_URL = 'https://wondrous-sawine-0270e5.netlify.app/vq-social-preview.png';
const SOCIAL_TITLE = 'VQ Capital Partners — Independent investment thinking';
const SOCIAL_DESCRIPTION =
  'VQ Capital Partners studies structural change before selecting the businesses best placed to capture and compound its value.';
const FORCE = process.argv.includes('--force');
const EXPORT_JSON = process.argv.includes('--export');

// Listed in the order they appear on the page.
const NEWS_ITEMS = [
  {
    "category": "Events",
    "name": "Perspectiv 2026: The global industrial capex supercycle.",
    "slug": "perspectiv-2026-the-global-industrial-capex-supercycle",
    "label_value": "July 2026 · Mumbai, India",
    "description": "A Public Markets gathering centred on how AI, geopolitics and industrial investment are reshaping the physical world—and the implications for India’s place within the cycle.",
    "image": "/moodboard/refinery-carburos.jpg",
    "is_featured": true,
    "button": {
      "text": "See event details",
      "type": "Internal",
      "link": "/contact"
    }
  },
  {
    "category": "Events",
    "name": "Inflexion Day 2023: The earlier questions remain in the archive.",
    "slug": "inflexion-day-2023-the-earlier-questions-remain-in-the-archive",
    "label_value": "18 March 2023 · Mumbai, India",
    "description": "An earlier investor gathering considered the art of identifying the right businesses at the right time. The value of an event is not only what was said on the day, but what can later be tested against outcomes.",
    "image": "/moodboard/auditorium-empty.jpg",
    "is_featured": false,
    "button": {
      "text": "Open the archived agenda",
      "type": "External",
      "link": "https://valuequest.in/wp-content/themes/value-quest/images/inflexion/VQ_InflexionDay_Agenda.pdf"
    }
  },
  {
    "category": "Videos",
    "name": "Harnessing Megatrends: How Industry Tailwinds Shape Long Term Value Creation",
    "slug": "harnessing-megatrends-how-industry-tailwinds-shape-long-term-value-creation",
    "label_value": "13 Jan 2025",
    "description": "Ravi Dharamshi shared his playbook on harnessing megatrends for non-linear wealth creation at the 8th Value Investing Pioneers Summit.",
    "image": "/vq-video-harnessing-megatrends.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=MWvQmvUF4aw"
    }
  },
  {
    "category": "Press coverage",
    "name": "India amid manufacturing renaissance, renewables great future idea: Ravi Dharamshi, ValueQuest",
    "slug": "india-amid-manufacturing-renaissance-renewables-great-future-idea-ravi-dharamshi-valuequest",
    "label_value": "5 Jan 2023",
    "description": "This interview appeared in ET Prime on 5 January 2023. India is the global back-office and world’s pharmacy, says Ravi Dharamshi.",
    "image": "/vq-video-ravi-et-prime.jpg",
    "is_featured": false,
    "button": {
      "text": "Read interview",
      "type": "External",
      "link": "https://economictimes.indiatimes.com/prime/money-and-markets/india-amid-manufacturing-renaissance-renewables-great-future-idea-ravi-dharamshi-of-valuequest/primearticleshow/96743879.cms"
    }
  },
  {
    "category": "Press coverage",
    "name": "Inside the Mind of a Successful Investor",
    "slug": "inside-the-mind-of-a-successful-investor",
    "label_value": "31 Mar 2022",
    "description": "Our CIO Mr. Ravi Dharamshi was recently interviewed by Mr. Vivek Bajaj, co-founder of StockEdge and Elearnmarkets. Our CIO spoke about successful investing, he has elaborated on the VQ Investing Framework. He discusses at length various aspects of the framework and the process VQ follows.",
    "image": "/interview-archive/963d15f13e5a5204a3.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=0iQ6XhNr1QU"
    }
  },
  {
    "category": "Videos",
    "name": "Ravi Dharamshi at TN Investors’ Association– 2021",
    "slug": "ravi-dharamshi-at-tn-investors-assn-2021",
    "label_value": "10 May 2021",
    "description": "In March 2021, Tamil Nadu Investors’ Association hosted our MD & CIO Mr. Ravi Dharamshi, who spoke about about Prince Pipes, an opportunity. Quick Summary:– Why look at Prince pipes? Real estate is on the cusp of revival– Home Improvement is probably a better way to play Real Estate Theme– Plastic pipes is witnessing the […]",
    "image": "/interview-archive/dbd516da486dc3806f.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=mtmtsn2Ll4M"
    }
  },
  {
    "category": "Videos",
    "name": "Ravi Dharamshi at Indian Investing Conclave – 2020",
    "slug": "ravi-dharamshi-at-indian-investing-conclave-2020",
    "label_value": "22 Feb 2021",
    "description": "In Dec 2020, Indian Investing Conclave hosted our MD & CIO Mr. Ravi Dharamshi, who spoke about about CPaaS (Communications Platform as a Service), an opportunity. Quick Summary: A CPaaS is a cloud-based platform that enables developers to add real-time communications features to their own applications without needing to build back end infrastructure and interfaces. […]",
    "image": "/interview-archive/f0df022bb5fa84a58a.jpg",
    "is_featured": false,
    "button": {
      "text": "Read summary",
      "type": "Internal",
      "link": "/perspectives/ravi-dharamshi-at-indian-investing-conclave-2020"
    }
  },
  {
    "category": "Press coverage",
    "name": "Ravi Dharamshi’s interview on ET Now – 12th June 2020",
    "slug": "ravi-dharamshis-interview-on-et-now-12th-june-2020",
    "label_value": "13 Jun 2020",
    "description": "To Know more click on the link below: https://www.timesnownews.com/business-economy/markets/article/rally-in-pharma-stocks-to-be-selective-from-here-on-ravi-dharmashi-of-valuequest/605337",
    "image": "/interview-archive/e2ca92554f9d3a2dbb.jpg",
    "is_featured": false,
    "button": {
      "text": "Read interview",
      "type": "External",
      "link": "https://www.timesnownews.com/business-economy/markets/article/rally-in-pharma-stocks-to-be-selective-from-here-on-ravi-dharmashi-of-valuequest/605337"
    }
  },
  {
    "category": "Press coverage",
    "name": "Ravi Dharamshi – Interview with ET Now – January 16th 2014",
    "slug": "ravi-dharamshi-interview-with-et-now-january-16th-2014",
    "label_value": "4 Feb 2014",
    "description": "",
    "image": "/interview-archive/fe8def043de3892388.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=X0FS7O-GJ0k"
    }
  },
  {
    "category": "Press coverage",
    "name": "Ravi Dharamshi – Interview with ET Now – September 26th 2013",
    "slug": "ravi-dharamshi-interview-with-et-now-september-26th-2013",
    "label_value": "4 Feb 2014",
    "description": "",
    "image": "/interview-archive/397f675b3ec2cd3a3f.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=Cp_vk7VOFMA"
    }
  },
  {
    "category": "Press coverage",
    "name": "Ravi Dharamshi – Interview with ET Now – May 4th 2013",
    "slug": "ravi-dharamshi-interview-with-et-now-may-4th-2013",
    "label_value": "4 Feb 2013",
    "description": "",
    "image": "/interview-archive/4fb7cbcad387282c76.jpg",
    "is_featured": false,
    "button": {
      "text": "Watch now",
      "type": "External",
      "link": "https://www.youtube.com/watch?v=ZSwh3qbz9tA"
    }
  }
];

const MIME_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

// Media is matched by file name, so images already uploaded by other seeds are reused.
async function ensureMedia(app, tempDir, urlPath) {
  if (!urlPath) return null;
  const fullUrl = urlPath.startsWith('http') ? urlPath : `${SITE_ORIGIN}${urlPath}`;
  const fileName = path.basename(urlPath);

  const existing = await app.db.query('plugin::upload.file').findOne({ where: { name: fileName } });
  if (existing) {
    return existing.id;
  }

  try {
    const res = await fetch(fullUrl);
    if (!res.ok) {
      console.warn(`[seed-news] Failed to download ${fullUrl}: HTTP ${res.status}`);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const dest = path.join(tempDir, fileName);
    fs.writeFileSync(dest, buf);

    const [uploaded] = await app.plugin('upload').service('upload').upload({
      data: { fileInfo: { name: fileName, alternativeText: fileName } },
      files: {
        filepath: dest,
        originalFilename: fileName,
        mimetype: MIME_TYPES[path.extname(fileName).toLowerCase()],
        size: buf.length,
      },
    });
    console.log(`[seed-news] Uploaded ${fileName} -> id=${uploaded.id}`);
    return uploaded.id;
  } catch (err) {
    console.warn(`[seed-news] Error uploading ${fullUrl}: ${err.message}`);
    return null;
  }
}

function buildNewsroomData(socialId) {
  const social = (socialNetwork) => ({
    socialNetwork,
    title: SOCIAL_TITLE,
    description: SOCIAL_DESCRIPTION,
    ...(socialId ? { image: socialId } : {}),
  });

  return {
    label: 'Updates',
    name: 'News & Events',
    description: 'News, press coverage and events from across VQ Capital Partners.',
    seo: {
      metaTitle: SOCIAL_TITLE,
      metaDescription: SOCIAL_DESCRIPTION,
      metaRobots: 'noindex, nofollow',
      metaViewport: 'width=device-width, initial-scale=1',
      ...(socialId ? { metaImage: socialId } : {}),
      metaSocial: [social('Facebook'), social('Twitter')],
    },
    content: [
      {
        __component: 'common.dynamic-section',
        name: 'News & Events',
        type: 'news-list',
      },
      {
        __component: 'common.bottom-link',
        name: 'continue',
        button: {
          buttonText: 'About VQ Capital Partners',
          type: 'Internal',
          buttonType: 'Primary',
          buttonLink: '/about-vq',
        },
      },
    ],
  };
}

async function run() {
  process.chdir(PROJECT_ROOT);
  require('dotenv').config({ path: path.join(PROJECT_ROOT, '.env') });

  if (!fs.existsSync(path.join(PROJECT_ROOT, 'dist/config/database.js'))) {
    throw new Error('dist/ not built. Run `npm run build` first.');
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vq-seed-news-'));
  let app;

  try {
    const { createStrapi } = require('@strapi/strapi');
    app = await createStrapi({ distDir: './dist' }).load();

    // Seed the News & Events single type
    const socialId = await ensureMedia(app, tempDir, SOCIAL_IMAGE_URL);
    const newsroomData = buildNewsroomData(socialId);
    const newsroom = await app.documents('api::newsroom.newsroom').findFirst();

    if (newsroom && !FORCE) {
      console.log(`[seed-news] Newsroom exists (documentId=${newsroom.documentId}). Pass --force to overwrite.`);
    } else if (newsroom && FORCE) {
      await app.documents('api::newsroom.newsroom').update({
        documentId: newsroom.documentId,
        data: newsroomData,
        status: 'published',
      });
      console.log(`[seed-news] Updated & published Newsroom (documentId=${newsroom.documentId})`);
    } else {
      const created = await app.documents('api::newsroom.newsroom').create({
        data: newsroomData,
        status: 'published',
      });
      console.log(`[seed-news] Created & published Newsroom (documentId=${created.documentId})`);
    }

    // Seed news items in page order
    for (const item of NEWS_ITEMS) {
      const imageId = await ensureMedia(app, tempDir, item.image);

      const itemData = {
        name: item.name,
        slug: item.slug,
        category: item.category,
        label_value: item.label_value,
        description: item.description,
        is_featured: Boolean(item.is_featured),
        cta_text: item.cta_text || 'Read more',
        ...(imageId ? { image: imageId } : {}),
        buttons: [
          {
            buttonText: item.button.text,
            type: item.button.type,
            buttonType: 'Primary',
            buttonLink: item.button.link,
          },
        ],
        seo: {
          metaTitle: `${item.name} | VQ Capital Partners`,
          metaDescription: item.description.slice(0, 160),
          ...(imageId ? { metaImage: imageId } : {}),
        },
      };

      const existing = await app.documents('api::news-item.news-item').findFirst({
        filters: { slug: { $eq: item.slug } },
      });

      if (existing && !FORCE) {
        console.log(`[seed-news] News item exists: ${item.slug}`);
      } else if (existing && FORCE) {
        await app.documents('api::news-item.news-item').update({
          documentId: existing.documentId,
          data: itemData,
          status: 'published',
        });
        console.log(`[seed-news] Updated & published News item: ${item.slug}`);
      } else {
        await app.documents('api::news-item.news-item').create({
          data: itemData,
          status: 'published',
        });
        console.log(`[seed-news] Created & published News item: ${item.slug}`);
      }
    }

    if (FORCE) {
      const validSlugs = new Set(NEWS_ITEMS.map((i) => i.slug));
      const allNews = await app.documents('api::news-item.news-item').findMany({ limit: 200 });
      for (const doc of allNews) {
        if (!validSlugs.has(doc.slug)) {
          await app.documents('api::news-item.news-item').delete({ documentId: doc.documentId });
          console.log(`[seed-news] Deleted stale News item: ${doc.slug}`);
        }
      }
    }

    if (EXPORT_JSON) {
      const { syncJSON } = require(path.join(PROJECT_ROOT, 'src/workers/upload-s3'));
      const r1 = await syncJSON('api::newsroom.newsroom');
      console.log('[seed-news] Export newsroom.json:', r1.status, r1.message);
      const r2 = await syncJSON('api::news-item.news-item');
      console.log('[seed-news] Export news-items.json:', r2.status, r2.message);
    }
  } finally {
    if (app) {
      await app.destroy();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[seed-news] Failed:', err);
    process.exit(1);
  });
