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
 * Find every currently present arbitrary-name JPG/JPEG, newest first.
 * The folder listing tells us which files exist; commit history supplies order.
 */
async function findAllUnnumberedJpegs(files) {
    const currentJpegs = new Map(
        files
            .filter(file =>
                file.type === "file" &&
                /\.(jpg|jpeg)$/i.test(file.name) &&
                !/^\d+\.(png|jpe?g)$/i.test(file.name)
            )
            .map(file => [file.name, file])
    );

    if (currentJpegs.size === 0) return [];

    const commitsUrl =
        \`https://api.github.com/repos/\${GITHUB_OWNER}/\${GITHUB_REPO}/commits\` +
        \`?path=\${encodeURIComponent(PICTURES_FOLDER)}&per_page=100\`;

    const commitsResponse = await fetch(commitsUrl, {
        headers: { "Accept": "application/vnd.github+json" }
    });
    if (!commitsResponse.ok) {
        throw new Error(\`Could not read upload history (HTTP \${commitsResponse.status})\`);
    }

    const commits = await commitsResponse.json();
    const ordered = [];
    const seen = new Set();

    for (const commit of commits) {
        if (seen.size === currentJpegs.size) break;

        const detailResponse = await fetch(
            \`https://api.github.com/repos/\${GITHUB_OWNER}/\${GITHUB_REPO}/commits/\${commit.sha}\`,
            { headers: { "Accept": "application/vnd.github+json" } }
        );
        if (!detailResponse.ok) continue;

        const detail = await detailResponse.json();
        for (const changedFile of (detail.files || [])) {
            const prefix = PICTURES_FOLDER + "/";
            if (!changedFile.filename.startsWith(prefix)) continue;

            const name = changedFile.filename.slice(prefix.length);
            if (!currentJpegs.has(name) || seen.has(name) || changedFile.status === "removed") {
                continue;
            }

            ordered.push(currentJpegs.get(name));
            seen.add(name);
        }
    }

    // Keep older files too, even if they fall outside the fetched history window.
    for (const [name, file] of currentJpegs) {
        if (!seen.has(name)) ordered.push(file);
    }
    return ordered;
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
