/*
 * Fun With German
 * Picture Gallery
 *
 * File naming system:
 *   001.png  = oldest
 *   002.png
 *   003.png
 *   ...
 *   048.jpg = newest
 *
 * The newest (highest-numbered) picture is displayed first.
 */

const GITHUB_OWNER = "srbee";
const GITHUB_REPO = "german";

const PICTURES_FOLDER = "pictures";
const BRANCH = "main";

const gallery = document.getElementById("gallery");


/*
 * Convert a numbered filename such as:
 *   001.png
 *   048.jpg
 *   049.jpeg
 * into its numerical part.
 */
function getFileNumber(filename) {
    const match = filename.match(/^(\d+)\.(png|jpe?g)$/i);

    if (match) {
        return parseInt(match[1], 10);
    }

    return -1;
}


/* Display an information/error message. */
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


/* Load numbered PNG and JPEG files from the GitHub pictures folder. */
async function loadPictures() {
    if (
        GITHUB_OWNER === "YOUR_GITHUB_USERNAME" ||
        GITHUB_REPO === "YOUR_REPOSITORY_NAME"
    ) {
        showMessage(
            "GitHub setup required",
            "Please enter your GitHub username and repository name in script.js."
        );
        return;
    }

    const apiUrl =
        `https://api.github.com/repos/` +
        `${encodeURIComponent(GITHUB_OWNER)}/` +
        `${encodeURIComponent(GITHUB_REPO)}/` +
        `contents/${PICTURES_FOLDER}?ref=${encodeURIComponent(BRANCH)}`;

    try {
        const response = await fetch(apiUrl, {
            headers: {
                "Accept": "application/vnd.github+json"
            }
        });

        if (!response.ok) {
            throw new Error(`GitHub returned HTTP ${response.status}`);
        }

        const files = await response.json();

        /*
         * Accept numbered PNG, JPG and JPEG files.
         * Examples: 047.png, 048.jpg, 049.jpeg
         */
        const pictureFiles = files.filter(file =>
            file.type === "file" &&
            /^\d+\.(png|jpe?g)$/i.test(file.name)
        );

        /*
         * Sort by filename number, highest first.
         * This keeps the newest sequentially numbered picture at the top.
         */
        pictureFiles.sort((a, b) =>
            getFileNumber(b.name) - getFileNumber(a.name)
        );

        if (pictureFiles.length === 0) {
            showMessage(
                "No numbered pictures found",
                `Please put numbered PNG or JPG files such as 001.png, 002.png or 048.jpg inside the "${PICTURES_FOLDER}" folder.`
            );
            return;
        }

        gallery.innerHTML = "";

        pictureFiles.forEach((file, index) => {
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
        });

    } catch (error) {
        console.error("Error loading pictures:", error);

        showMessage(
            "Could not load pictures",
            "Please check your GitHub username, repository name, branch, and pictures folder."
        );
    }
}


/* Start the gallery. */
loadPictures();
