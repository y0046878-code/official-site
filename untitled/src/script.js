
const categories = [
  { name: "طبيعة", emoji: "🌿", query: "nature landscape" },
  { name: "سيارات", emoji: "🚗", query: "sports cars" },
  { name: "فضاء", emoji: "🌌", query: "galaxies space" },
  { name: "زهور", emoji: "🌸", query: "flowers" },
  { name: "حيوانات", emoji: "🐱", query: "animals" },
  { name: "مدن", emoji: "🏙️", query: "city skyline" },
  { name: "ألعاب", emoji: "🎮", query: "gaming computer" },
  { name: "بيوت", emoji: "🏠", query: "modern houses architecture" },
  { name: "أنمي", emoji: "🎨", query: "anime illustration" },
  { name: "بحار", emoji: "🌊", query: "ocean beach" },
  { name: "طعام", emoji: "🍔", query: "food photography" },
  { name: "رياضة", emoji: "⚽", query: "sports" },
  { name: "تقنية", emoji: "💻", query: "technology computers" },
  { name: "فخامة", emoji: "💎", query: "luxury interior design" },
  { name: "سفر", emoji: "✈️", query: "travel landmarks" }
];

const PAGE_SIZE = 24;
const MAX_IMAGES = 1500;

const gallery = document.getElementById("gallery");
const search = document.getElementById("search");
const moreBtn = document.getElementById("moreBtn");
const mobileBtn = document.getElementById("mobileBtn");
const desktopBtn = document.getElementById("desktopBtn");
const title = document.getElementById("selectedTitle");
const status = document.getElementById("status");
const preview = document.getElementById("preview");
const nav = document.querySelector(".categories");

let activeCategory = "الكل";
let selectedPhoto = null;
let visibleCount = PAGE_SIZE;
let photos = [];
let nextOffset = 0;
let loading = false;
let finished = false;
let requestNumber = 0;
let controller = null;

function resetSelection() {
  selectedPhoto = null;

  mobileBtn.disabled = true;
  desktopBtn.disabled = true;

  title.textContent = "اختر خلفيتك المفضلة";

  preview.innerHTML =
    "<span>🖼️</span><p>لم تختر صورة بعد</p>";

  status.textContent = "اختر صورة أولاً 💗";
}

function buildCategories() {
  nav.innerHTML = "";

  const allCategories = [
    { name: "الكل", emoji: "✨" },
    ...categories
  ];

  allCategories.forEach(cat => {
    const button = document.createElement("button");

    button.textContent = cat.emoji + " " + cat.name;
    button.dataset.category = cat.name;

    if (cat.name === "الكل") {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      activeCategory = cat.name;

      nav.querySelectorAll("button").forEach(b => {
        b.classList.remove("active");
      });

      button.classList.add("active");

      resetSelection();
      loadCategory();
    });

    nav.appendChild(button);
  });
}

function currentQuery() {
  const searchText = search.value.trim();

  if (activeCategory === "الكل") {
    return searchText || "beautiful wallpaper";
  }

  const cat = categories.find(
    c => c.name === activeCategory
  );

  return [
    cat ? cat.query : "",
    searchText
  ].filter(Boolean).join(" ");
}

function render() {
  gallery.innerHTML = "";

  const fragment = document.createDocumentFragment();

  photos.slice(0, visibleCount).forEach(photo => {
    const card = document.createElement("button");

    card.className = "wallpaper";
    card.type = "button";

    if (selectedPhoto?.url === photo.url) {
      card.classList.add("selected");
    }

    const img = document.createElement("img");

    img.src = photo.thumb;
    img.alt = photo.title;
    img.loading = "lazy";

    const label = document.createElement("span");

    label.textContent = photo.title;

    card.append(img, label);

    card.addEventListener("click", () => {
      selectPhoto(photo);
    });

    fragment.appendChild(card);
  });

  gallery.appendChild(fragment);

  if (!photos.length && !loading) {
    gallery.innerHTML =
      "<p>لم نجد صوراً. جرّب البحث بكلمة أخرى 🌸</p>";
  }

  moreBtn.style.display =
    (!finished || visibleCount < photos.length) &&
    photos.length > 0
      ? "block"
      : "none";
}

function selectPhoto(photo) {
  selectedPhoto = photo;

  document.querySelectorAll(".wallpaper").forEach(card => {
    card.classList.remove("selected");
  });

  const cards = [...document.querySelectorAll(".wallpaper")];

  const index = photos
    .slice(0, visibleCount)
    .findIndex(p => p.url === photo.url);

  if (index >= 0 && cards[index]) {
    cards[index].classList.add("selected");
  }

  title.textContent = "الصورة المختارة: " + photo.title;

  preview.innerHTML = "";

  const img = document.createElement("img");

  img.src = photo.thumb;
  img.alt = photo.title;

  preview.appendChild(img);

  mobileBtn.disabled = false;
  desktopBtn.disabled = false;

  status.textContent = "يمكنك الآن تحميل الخلفية 💗";
}

async function fetchPage(query, offset, signal) {
  const url = new URL(
    "https://commons.wikimedia.org/w/api.php"
  );

  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: query + " filetype:bitmap",
    gsrnamespace: "6",
    gsrlimit: String(PAGE_SIZE),
    gsroffset: String(offset),
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "1200",
    format: "json",
    origin: "*"
  });

  url.search = params.toString();

  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error("Image service unavailable");
  }

  const data = await response.json();

  const pages = Object.values(
    data.query?.pages || {}
  );

  return pages
    .filter(page =>
      page.imageinfo?.[0]?.thumburl &&
      page.imageinfo?.[0]?.url
    )
    .map(page => ({
      title: page.title.replace("File:", ""),
      thumb: page.imageinfo[0].thumburl,
      url: page.imageinfo[0].url
    }));
}

async function loadCategory() {
  requestNumber++;

  if (controller) {
    controller.abort();
  }

  controller = new AbortController();

  photos = [];
  nextOffset = 0;
  visibleCount = PAGE_SIZE;
  finished = false;
  loading = false;

  gallery.innerHTML = "<p>جاري تحميل الصور... 🌸</p>";

  moreBtn.style.display = "none";

  await loadMore(
    requestNumber,
    currentQuery(),
    controller.signal
  );
}

async function loadMore(
  currentRequest = requestNumber,
  query = currentQuery(),
  signal = controller?.signal
) {
  if (
    loading ||
    finished ||
    photos.length >= MAX_IMAGES
  ) {
    return;
  }

  loading = true;
  moreBtn.disabled = true;
  moreBtn.textContent = "جاري تحميل الصور...";

  try {
    const results = await fetchPage(
      query,
      nextOffset,
      signal
    );

    if (currentRequest !== requestNumber) return;

    const existing = new Set(
      photos.map(photo => photo.url)
    );

    const unique = results.filter(
      photo => !existing.has(photo.url)
    );

    photos.push(...unique);

    nextOffset += PAGE_SIZE;

    if (
      results.length < PAGE_SIZE ||
      nextOffset >= MAX_IMAGES ||
      photos.length >= MAX_IMAGES
    ) {
      finished = true;
    }

    render();

    if (!photos.length) {
      status.textContent = "لم نجد صوراً مطابقة.";
    }

  } catch (error) {
    if (
      error.name !== "AbortError" &&
      currentRequest === requestNumber
    ) {
      gallery.innerHTML =
        "<p>تعذر الاتصال بمصدر الصور. حاول مرة أخرى.</p>";

      status.textContent =
        "تأكد من اتصالك بالإنترنت.";
    }

  } finally {
    if (currentRequest === requestNumber) {
      loading = false;

      moreBtn.disabled = false;
      moreBtn.textContent = "عرض المزيد من الخلفيات";

      render();
    }
  }
}

moreBtn.addEventListener("click", async () => {
  if (visibleCount < photos.length) {
    visibleCount = Math.min(
      visibleCount + PAGE_SIZE,
      photos.length
    );

    render();
    return;
  }

  await loadMore();
});

let searchTimer;

search.addEventListener("input", () => {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(() => {
    resetSelection();
    loadCategory();
  }, 600);
});

// تجهيز الصورة وتحميلها بمقاس مناسب للجهاز
async function download(width, height, device) {
  if (!selectedPhoto) return;

  const photo = selectedPhoto;

  mobileBtn.disabled = true;
  desktopBtn.disabled = true;

  status.textContent = "جاري تجهيز الخلفية... 💗";

  let objectURL = null;

  try {
    const response = await fetch(photo.thumb);

    if (!response.ok) {
      throw new Error("Download failed");
    }

    const blob = await response.blob();

    objectURL = URL.createObjectURL(blob);

    const img = new Image();
    img.src = objectURL;

    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Canvas unavailable");
    }

    const scale = Math.max(
      width / img.width,
      height / img.height
    );

    const cropWidth = width / scale;
    const cropHeight = height / scale;

    const sourceX = (img.width - cropWidth) / 2;
    const sourceY = (img.height - cropHeight) / 2;

    ctx.drawImage(
      img,
      sourceX,
      sourceY,
      cropWidth,
      cropHeight,
      0,
      0,
      width,
      height
    );

    const finalBlob = await new Promise(resolve => {
      canvas.toBlob(resolve, "image/jpeg", 0.92);
    });

    if (!finalBlob) {
      throw new Error("Image conversion failed");
    }

    const finalURL = URL.createObjectURL(finalBlob);

    const link = document.createElement("a");

    link.href = finalURL;
    link.download = `Wallpaper-${device}.jpg`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(finalURL);
    }, 10000);

    status.textContent = "تم تجهيز الخلفية بنجاح 💜";

  } catch (error) {
    status.textContent =
      "تعذر تجهيز الصورة. سيتم فتح الصورة الأصلية.";

    window.open(photo.url, "_blank");

  } finally {
    if (objectURL) {
      URL.revokeObjectURL(objectURL);
    }

    mobileBtn.disabled = !selectedPhoto;
    desktopBtn.disabled = !selectedPhoto;
  }
}

mobileBtn.addEventListener("click", () => {
  download(1080, 1920, "Mobile");
});

desktopBtn.addEventListener("click", () => {
  download(2560, 1440, "Desktop");
});

// تشغيل الموقع
buildCategories();
loadCategory();