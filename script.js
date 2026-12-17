/*
 * Fun With German — automatic newest-poster handling
 *
 * Numbered files (001.png, 047.png, 048.jpg) remain sorted
 * by their number, newest number first.
 *
 * The newest arbitrarily named JPG/JPEG uploaded to pictures/
 * is detected from GitHub commit history and displayed above them.
 */

const GITHUB_OWNER = "srbee";
const GITHUB_REPO = "german";
const PICTURES_FOLDER = "pictures";
const BRANCH = "main";

const gallery = document.getElementById("gallery");

function getFileNumber(filename) {
    const match = filename.match(/^(\d+)\.(png|jpe?g)$/i);
    return match ? parseInt(match[1], 10) : -1;
}

function showMessage(title, text) {
    gallery.innerHTML = "";
    const box = document.createElement("div");
    box.className = "message";

    const heading = document.createElement("strong");
    heading.textContent = title;

    const message = document.createElement("span");
    message.textContent = text;

    box.appendChild(heading);
    box.appendChild(message);
    gallery.appendChild(box);
}

/*
 * Find every arbitrary-name JPG/JPEG and sort by its own latest upload/update.
 * Querying history per file avoids losing older JPGs when several uploads exist.
 */
async function findAllUnnumberedJpegs(files) {
    // Include every non-numbered JPG/JPEG, irrespective of its filename.
    const jpegs = files.filter(file =>
        file.type === "file" &&
        /\.(jpg|jpeg)$/i.test(file.name) &&
        !/^\d+\.(png|jpe?g)$/i.test(file.name)
    );

    // Ask GitHub for the latest commit affecting each image. A timeout or
    // API error must never cause an image to be omitted from the gallery.
    const dated = await Promise.all(jpegs.map(async file => {
        const path = PICTURES_FOLDER + "/" + file.name;
        const url = "https://api.github.com/repos/" + GITHUB_OWNER + "/" +
            GITHUB_REPO + "/commits?path=" + encodeURIComponent(path) + "&per_page=1";

        let timer;
        try {
            const controller = new AbortController();
            timer = setTimeout(() => controller.abort(), 8000);

            const response = await fetch(url, {
                headers: { "Accept": "application/vnd.github+json" },
                signal: controller.signal
            });
            if (!response.ok) throw new Error("History HTTP " + response.status);

            const history = await response.json();
            const rawDate = history.length
                ? history[0].commit.committer.date
                : null;
            const date = rawDate ? new Date(rawDate).getTime() : 0;

            return { file, date: Number.isFinite(date) ? date : 0 };
        } catch (error) {
            console.warn("Could not read upload date for " + file.name, error);
            return { file, date: 0 };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }));

    // Newest upload first. Failed lookups remain included at the end.
    dated.sort((a, b) => b.date - a.date || a.file.name.localeCompare(b.file.name));
    return dated.map(item => item.file);
}

function addPicture(file, index) {
    const figure = document.createElement("figure");
    figure.className = "picture-card";

    const image = document.createElement("img");
    image.src = file.download_url;
    image.alt = `Fun With German picture ${index + 1}`;
    image.loading = index === 0 ? "eager" : "lazy";
    image.decoding = "async";

    const caption = document.createElement("figcaption");
    caption.className = "picture-number";
    caption.textContent = file.name;

    figure.appendChild(image);
    figure.appendChild(caption);
    gallery.appendChild(figure);
}

async function loadPictures() {
    const apiUrl =
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/` +
        `${PICTURES_FOLDER}?ref=${encodeURIComponent(BRANCH)}`;

    try {
        const response = await fetch(apiUrl, {
            headers: { "Accept": "application/vnd.github+json" }
        });

        if (!response.ok) {
            throw new Error(`GitHub returned HTTP ${response.status}`);
        }

        const files = await response.json();

        const unnumberedJpegs = await findAllUnnumberedJpegs(files);

        const numberedPictures = files
            .filter(file =>
                file.type === "file" &&
                /^\d+\.(png|jpe?g)$/i.test(file.name)
            )
            .sort((a, b) => getFileNumber(b.name) - getFileNumber(a.name));

        gallery.innerHTML = "";

        let index = 0;
        unnumberedJpegs.forEach(file => addPicture(file, index++));
        numberedPictures.forEach(file => addPicture(file, index++));

        if (index === 0) {
            showMessage(
                "No pictures found",
                `Upload numbered PNG/JPG files or an arbitrarily named JPG/JPEG into the "${PICTURES_FOLDER}" folder.`
            );
        }
    } catch (error) {
        console.error("Error loading pictures:", error);
        showMessage(
            "Could not load pictures",
            "Please check the GitHub repository, pictures folder, and GitHub API availability. Reload the page to try again."
        );
    }
}

loadPictures();
