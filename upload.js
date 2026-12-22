
const mediaInput = document.getElementById("mediaFiles");
const filePreview = document.getElementById("filePreview");
const uploadForm = document.getElementById("uploadForm");
const uploadStatus = document.getElementById("uploadStatus");
const guestName = document.getElementById("guestName");
const submitButton = uploadForm.querySelector("button");

const params = new URLSearchParams(window.location.search);

const eventSlug = params.get("event") || "milica-nikola";
const uploadToken = params.get("token");

const MB = 1024 * 1024;

let selectedFiles = [];
let previewUrls = [];

function clearPreview() {
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = [];
    filePreview.replaceChildren();
}

function renderPreview() {

    clearPreview();

    selectedFiles.forEach(file => {

        const item = document.createElement("div");
        item.className = "preview-item";

        let media;

        if (file.type.startsWith("image/")) {

            media = document.createElement("img");
            media.alt = file.name;

        } else if (file.type.startsWith("video/")) {

            media = document.createElement("video");
            media.muted = true;
            media.playsInline = true;
            media.preload = "metadata";

        }

        function showFallback() {

            const fallback = document.createElement("span");
            fallback.className = "preview-fallback";
            fallback.textContent = file.name;

            item.replaceChildren(fallback);

        }

        if (media) {

            const url = URL.createObjectURL(file);
            previewUrls.push(url);

            media.addEventListener("error", showFallback, {
                once: true
            });

            media.src = url;
            item.appendChild(media);

        } else {

            showFallback();

        }

        filePreview.appendChild(item);

    });

}

mediaInput.addEventListener("change", () => {

    selectedFiles = Array.from(mediaInput.files);

    renderPreview();

    uploadStatus.textContent =
        `Odabrano fajlova: ${selectedFiles.length}`;

});

function uploadFile(file, name, onProgress) {

    return new Promise((resolve, reject) => {

        const formData = new FormData();

        formData.append("file", file);
        formData.append("guestName", name);

        const url = new URL(
            `${SUPABASE_URL}/functions/v1/upload-memory`
        );

        url.searchParams.set("event", eventSlug);

        const xhr = new XMLHttpRequest();

        xhr.open("POST", url.toString());

        xhr.setRequestHeader("apikey", SUPABASE_KEY);
        xhr.setRequestHeader("x-upload-token", uploadToken);

        xhr.timeout = 180000;

        xhr.upload.onprogress = event => {

            if (event.lengthComputable) {

                const percent = Math.round(
                    event.loaded / event.total * 100
                );

                onProgress(percent);

            }

        };

        xhr.onload = () => {

            let result;

            try {
                result = JSON.parse(xhr.responseText);
            } catch {
                result = {};
            }

            if (
                xhr.status >= 200 &&
                xhr.status < 300 &&
                result.success
            ) {

                resolve(result);

            } else {

                reject(new Error(
                    result.error ||
                    `Greška servera (${xhr.status}).`
                ));

            }

        };

        xhr.onerror = () => {
            reject(new Error("Greška internet konekcije."));
        };

        xhr.ontimeout = () => {
            reject(new Error("Vrijeme za slanje je isteklo."));
        };

        xhr.send(formData);

    });

}

uploadForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!uploadToken) {

        uploadStatus.textContent =
            "Pristupite albumu putem QR koda sa zahvalnice.";

        return;

    }

    if (selectedFiles.length === 0) {

        uploadStatus.textContent =
            "Izaberite fotografije ili snimke.";

        return;

    }

    const files = [...selectedFiles];
    const name = guestName.value.trim();

    const failedFiles = [];

    let successful = 0;

    submitButton.disabled = true;
    mediaInput.disabled = true;
    guestName.disabled = true;

    submitButton.textContent = "Slanje uspomena...";

    try {

        for (let i = 0; i < files.length; i++) {

            const file = files[i];

            const isImage = file.type.startsWith("image/");
            const isVideo = file.type.startsWith("video/");

            const maxSize = isImage ? 15 * MB : 50 * MB;

            if (
                (!isImage && !isVideo) ||
                file.size > maxSize ||
                file.size === 0
            ) {

                failedFiles.push(file);
                continue;

            }

            try {

                await uploadFile(file, name, percent => {

                    uploadStatus.textContent =
                        `Slanje ${i + 1}/${files.length} — ${percent}%`;

                });

                successful++;

            } catch (error) {

                console.error(file.name, error.message);

                failedFiles.push(file);

            }

        }

        selectedFiles = failedFiles;

        const transfer = new DataTransfer();

        failedFiles.forEach(file => {
            transfer.items.add(file);
        });

        mediaInput.files = transfer.files;

        renderPreview();

        if (failedFiles.length === 0) {

            uploadForm.reset();

            uploadStatus.textContent =
                `Hvala vam! Uspješno ste podijelili ${successful} uspomena. ♡`;

            uploadStatus.className = "success-message";

        } else {

            uploadStatus.textContent =
                `Poslato: ${successful}. Neuspješno: ${failedFiles.length}. Pokušajte ponovo.`;

            uploadStatus.className = "error-message";

        }

    } finally {

        submitButton.disabled = false;
        mediaInput.disabled = false;
        guestName.disabled = false;

        submitButton.textContent = "Podijeli uspomene ♡";

    }

});

window.addEventListener("pagehide", clearPreview);