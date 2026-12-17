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
 * Find the most recently uploaded arbitrary-name JPG/JPEG.
 * The commits endpoint is scoped to pictures/, so unrelated
 * changes elsewhere in the repository do not affect the result.
 */
async function findNewestUnnumberedJpeg() {
    const commitsUrl =
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/commits` +
        `?path=${encodeURIComponent(PICTURES_FOLDER)}&per_page=20`;

    const commitsResponse = await fetch(commitsUrl, {
        headers: { "Accept": "application/vnd.github+json" }
    });

    if (!commitsResponse.ok) {
        throw new Error(`Could not read upload history (HTTP ${commitsResponse.status})`);
    }

    const commits = await commitsResponse.json();

    for (const commit of commits) {
        const detailUrl =
            `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/commits/${commit.sha}`;

        const detailResponse = await fetch(detailUrl, {
            headers: { "Accept": "application/vnd.github+json" }
        });

        if (!detailResponse.ok) continue;

        const detail = await detailResponse.json();
        const changedJpeg = (detail.files || []).find(file => {
            const prefix = PICTURES_FOLDER + "/";
            const name = file.filename.startsWith(prefix)
                ? file.filename.slice(prefix.length)
                : "";

            return (
                name &&
                !/^\d+\.(png|jpe?g)$/i.test(name) &&
                /\.(jpg|jpeg)$/i.test(name) &&
                file.status !== "removed"
            );
        });

        if (changedJpeg) {
            const name = changedJpeg.filename.slice(PICTURES_FOLDER.length + 1);
            return {
                name,
                download_url:
                    `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${BRANCH}/` +
                    `${PICTURES_FOLDER}/${encodeURIComponent(name).replace(/%2F/gi, "/")}`
            };
        }
    }

    return null;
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
        const [response, newestUnnumbered] = await Promise.all([
            fetch(apiUrl, {
                headers: { "Accept": "application/vnd.github+json" }
            }),
            findNewestUnnumberedJpeg()
        ]);

        if (!response.ok) {
            throw new Error(`GitHub returned HTTP ${response.status}`);
        }

        const files = await response.json();

        const numberedPictures = files
            .filter(file =>
                file.type === "file" &&
                /^\d+\.(png|jpe?g)$/i.test(file.name)
            )
            .sort((a, b) => getFileNumber(b.name) - getFileNumber(a.name));

        gallery.innerHTML = "";

        let index = 0;

        if (newestUnnumbered) {
            addPicture(newestUnnumbered, index++);
        }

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
