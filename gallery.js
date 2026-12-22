
const galleryGrid = document.getElementById("galleryGrid");
const galleryStatus = document.getElementById("galleryStatus");
const albumSelect = document.getElementById("albumSelect");

const lightbox = document.getElementById("lightbox");
const lightboxContent = document.getElementById("lightboxContent");
const lightboxInfo = document.getElementById("lightboxInfo");

let memories = [];
let albums = [];
let currentAlbum = null;
let currentFilter = "all";
let currentMemory = null;
let loadVersion = 0;

const bucket = supabaseClient.storage
    .from("wedding-memories");

function formatDate(value) {

    return new Date(value).toLocaleString("sr-Latn-ME", {
        timeZone: "Europe/Podgorica",
        dateStyle: "medium",
        timeStyle: "short"
    });

}

function formatWeddingDate(value) {

    return new Date(value + "T12:00:00Z")
        .toLocaleDateString("sr-Latn-ME", {
            timeZone: "Europe/Podgorica",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

}

function isVideo(memory) {
    return memory.file_type.startsWith("video/");
}

async function initializeGallery() {

    galleryStatus.textContent = "Učitavanje albuma...";

    try {

        const { data: authData, error: authError } =
            await supabaseClient.auth.getUser();

        if (authError || !authData.user) {

            window.location.replace("login.html");
            return;

        }

        const { data: memberships, error: memberError } =
            await supabaseClient
                .from("event_members")
                .select("event_id")
                .eq("user_id", authData.user.id);

        if (memberError) throw memberError;

        const eventIds = memberships.map(
            member => member.event_id
        );

        if (!eventIds.length) {

            galleryStatus.textContent =
                "Trenutno nemate pristup nijednom albumu.";

            return;

        }

        const { data: events, error: eventsError } =
            await supabaseClient
                .from("events")
                .select("id, couple_name, slug, wedding_date")
                .in("id", eventIds);

        if (eventsError) throw eventsError;

        albums = events;

        if (!albums.length) {

            galleryStatus.textContent =
                "Nema dostupnih albuma.";

            return;

        }

        albumSelect.replaceChildren();

        albums.forEach(album => {

            const option = document.createElement("option");

            option.value = album.id;
            option.textContent = album.couple_name;

            albumSelect.appendChild(option);

        });

        albumSelect.hidden = albums.length < 2;

        await loadAlbum(albums[0].id);

    } catch (error) {

        console.error(error);

        galleryStatus.textContent =
            "Album trenutno nije moguće učitati.";

    }

}

async function loadAlbum(albumId) {

    const version = ++loadVersion;

    currentAlbum = albums.find(
        album => album.id === albumId
    );

    if (!currentAlbum) return;

    if (lightbox.open) lightbox.close();

    albumSelect.value = albumId;

    document.getElementById("coupleName").textContent =
        currentAlbum.couple_name;

    document.getElementById("weddingDate").textContent =
        formatWeddingDate(currentAlbum.wedding_date);

    galleryStatus.textContent = "Učitavanje uspomena...";

    galleryGrid.replaceChildren();

    memories = [];
    updateStatistics();

    try {

        const { data, error } =
            await supabaseClient
                .from("memories")
                .select(
                    "id, guest_name, file_path, file_type, file_size, created_at"
                )
                .eq("event_id", albumId)
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(0, 999);

        if (error) throw error;

        if (version !== loadVersion) return;

        memories = data;

        updateStatistics();

        if (!memories.length) {

            galleryStatus.textContent =
                "Vaše prve uspomene tek stižu. ♡";

            return;

        }

        const { data: signedFiles, error: signedError } =
            await bucket.createSignedUrls(
                memories.map(memory => memory.file_path),
                3600
            );

        if (signedError) throw signedError;

        if (version !== loadVersion) return;

        const signedMap = new Map(
            signedFiles.map(file => [
                file.path,
                file.signedUrl
            ])
        );

        memories = memories.map(memory => ({
            ...memory,
            url: signedMap.get(memory.file_path)
        }));

        renderGallery();

    } catch (error) {

        if (version !== loadVersion) return;

        console.error(error);

        galleryStatus.textContent =
            "Greška pri učitavanju uspomena.";

    }

}

function updateStatistics() {

    const photos = memories.filter(
        memory => memory.file_type.startsWith("image/")
    ).length;

    const videos = memories.filter(isVideo).length;

    document.getElementById("totalCount").textContent =
        memories.length;

    document.getElementById("photoCount").textContent =
        photos;

    document.getElementById("videoCount").textContent =
        videos;

}

function renderGallery() {

    galleryGrid.replaceChildren();

    const filtered = memories.filter(memory => {

        if (currentFilter === "all") return true;

        return memory.file_type.startsWith(
            currentFilter + "/"
        );

    });

    galleryStatus.textContent = filtered.length
        ? ""
        : "Još nema uspomena u ovoj kategoriji. ♡";

    filtered.forEach(memory => {

        const card = document.createElement("article");
        card.className = "memory-card";

        const wrapper = document.createElement("button");
        wrapper.className = "media-wrapper";
        wrapper.type = "button";
        wrapper.setAttribute("aria-label", "Otvori uspomenu");

        function showPlaceholder() {

            const placeholder = document.createElement("span");

            placeholder.className = "media-placeholder";

            placeholder.textContent = isVideo(memory)
                ? "▶ Video-snimak"
                : "♡ Fotografija";

            wrapper.replaceChildren(placeholder);

        }

        if (isVideo(memory) || !memory.url) {

            showPlaceholder();

        } else {

            const image = document.createElement("img");

            image.loading = "lazy";
            image.alt = "Uspomena sa vjenčanja";

            image.addEventListener("error", showPlaceholder, {
                once: true
            });

            image.src = memory.url;

            wrapper.appendChild(image);

        }

        wrapper.addEventListener("click", () => {
            openMemory(memory);
        });

        const info = document.createElement("div");
        info.className = "memory-info";

        const guest = document.createElement("p");

        guest.textContent =
            "Od: " + (memory.guest_name || "Dragi gost");

        const date = document.createElement("p");
        date.className = "memory-date";
        date.textContent = formatDate(memory.created_at);

        const download = document.createElement("button");
        download.className = "download-button";
        download.textContent = "Preuzmi ↓";

        download.addEventListener("click", () => {
            downloadMemory(memory, download);
        });

        info.append(guest, date, download);

        card.append(wrapper, info);

        galleryGrid.appendChild(card);

    });

}

async function openMemory(memory) {

    currentMemory = memory;

    lightboxContent.textContent = "Učitavanje...";

    lightboxInfo.textContent =
        (memory.guest_name || "Dragi gost") +
        " · " + formatDate(memory.created_at);

    if (!lightbox.open) lightbox.showModal();

    try {

        const { data, error } =
            await bucket.createSignedUrl(
                memory.file_path,
                3600
            );

        if (error) throw error;

        if (currentMemory !== memory || !lightbox.open) {
            return;
        }

        const media = document.createElement(
            isVideo(memory) ? "video" : "img"
        );

        if (isVideo(memory)) {

            media.controls = true;
            media.playsInline = true;
            media.autoplay = true;

        } else {

            media.alt = "Uspomena sa vjenčanja";

        }

        media.addEventListener("error", () => {

            lightboxContent.textContent =
                "Pregled nije podržan. Preuzmite originalni fajl.";

        }, { once: true });

        media.src = data.signedUrl;

        lightboxContent.replaceChildren(media);

    } catch (error) {

        console.error(error);

        if (currentMemory === memory && lightbox.open) {

            lightboxContent.textContent =
                "Uspomenu nije moguće otvoriti.";

        }

    }

}

async function downloadMemory(memory, button) {

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Preuzimanje...";

    try {

        const { data, error } =
            await bucket.createSignedUrl(
                memory.file_path,
                120,
                { download: true }
            );

        if (error) throw error;

        const link = document.createElement("a");

        link.href = data.signedUrl;
        link.download = memory.file_path.split("/").pop();

        document.body.appendChild(link);
        link.click();
        link.remove();

    } catch (error) {

        console.error(error);

        alert("Preuzimanje nije uspjelo. Pokušajte ponovo.");

    } finally {

        button.disabled = false;
        button.textContent = originalText;

    }

}

document.querySelectorAll(".filter").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".filter").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        currentFilter = button.dataset.filter;

        renderGallery();

    });

});

albumSelect.addEventListener("change", () => {
    loadAlbum(albumSelect.value);
});

document.getElementById("refreshButton")
    .addEventListener("click", () => {

        if (currentAlbum) {
            loadAlbum(currentAlbum.id);
        }

    });

document.getElementById("closeLightbox")
    .addEventListener("click", () => {
        lightbox.close();
    });

lightbox.addEventListener("close", () => {

    lightboxContent.replaceChildren();
    currentMemory = null;

});

document.getElementById("lightboxDownload")
    .addEventListener("click", event => {

        if (currentMemory) {
            downloadMemory(currentMemory, event.currentTarget);
        }

    });

document.getElementById("logoutButton")
    .addEventListener("click", async () => {

        const { error } =
            await supabaseClient.auth.signOut();

        if (error) {

            alert("Odjava nije uspjela. Pokušajte ponovo.");
            return;

        }

        window.location.replace("login.html");

    });

supabaseClient.auth.onAuthStateChange((event) => {

    if (event === "SIGNED_OUT") {
        window.location.replace("login.html");
    }

});

initializeGallery();
