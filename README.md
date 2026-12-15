# Matix The Math Club 📊

Welcome to the official repository for **[Matix The Math Club](https://www.matixthemathclub.com/)**. This platform is built to make learning, practicing, and playing with math interactive and fun. Hosted entirely on **GitHub Pages** using the user page repository structure.

---
# Contents 📖
1. **[🚀 Live Site](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#-live-site)**
2. **[⚙️ Features & Modules](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#%EF%B8%8F-features--modules)**
3. **[🛠️ Technology Stack](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#%EF%B8%8F-technology-stack)**
4. **[💻 Local Setup & Development](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#-local-setup--development)**
5. **[📝 Ongoing Adjustments & Roadmap](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#-ongoing-adjustments--roadmap)**
6. **[🤝 Contributions](https://github.com/Gha15/Gha15.github.io/blob/main/README.md#-contributions)**
---

## 🚀 Live Site
The site is active and deployed at: **[matixthemathclub.com](https://www.matixthemathclub.com/)** but the site deploy after build does not always work so also check the **[vercel version of site](https://gha15-github-io.vercel.app/)**

---

## ⚙️ Features & Modules

*   **Club Dashboard:** Real-time (or counter-based) view of total site traffic, available math lessons, active online gaming sessions, and pending recommendations.
*   **Lessons Portal:** A structured syllabus hub containing math content and practice materials.
*   **Training Ground:** An interactive subsection featuring tools like the **Matrix Problem Generator** to practice linear algebra and math mechanics.
*   **Math Fight:** A gaming space designed for competitive mathematical matches.
*   **🍎 Teacher tab + 🎯 Matix Present:** teachers (tick *I'm a teacher* when creating an account, or turn it on in *My account*) make quizzes with a style and five question types (Quiz, True or false, Multiple answers, Type answer, Poll, optional picture/YouTube video), then run them live on the smart board. Students join at **[/join](https://www.matixthemathclub.com/join/)** with the Game PIN or QR code, no account needed, pick a name and a math avatar, and answer with coloured math-sign buttons (+ − × ÷). Timer, points for speed, streaks, leaderboard, podium and CSV results. Code: `assets/matix-present.js`.
*   **A link for everything:** `/games/<game id>`, `/teacher`, `/live/<PIN>`, `/present/<user>/<set>` (slideshows, open to anybody) and `/join/<PIN>` (clean paths are sent to the app by `404.html`).
*   **Idea Submission Form:** A community feedback route for submitting feature suggestions directly to the platform.

---

## 🛠️ Technology Stack

*   **Frontend:** HTML5, CSS3, JavaScript (ES6+).
*   **Hosting:** Deployed via [GitHub Pages](https://pages.github.com/) using the apex user deployment format under **[Gha15.github.io](https://github.com/Gha15/Gha15.github.io)**.
*   **Domain Mapping:** Configured with a custom apex domain mapping to point directly to `matixthemathclub.com`.

---

## 💻 Local Setup & Development

To clone, test, or run this website locally on your computer:

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Gha15/Gha15.github.io/
   ```
2. **Navigate into the folder:**
   ```bash
   cd Gha15.github.io
   ```
3. **Run a local static server:**
   * Using Python (Built-in):
     ```bash
     python -m http.server 8000
     ```
   * Using Node.js:
     ```bash
     npx live-server
     ```
4. **View in your browser:** Open `http://localhost:8000` or the port provided by your server software.

---

## 📝 Ongoing Adjustments & Roadmap

*   **Secure Access Requirements:** Complete the link verification logic required to seamlessly unlock the [Training Ground Matrix Generator](https://www.matixthemathclub.com/lessons/exercises/) straight from the central Lessons Portal.
*   **Idea Submission System:** Fix backend connectivity or form-handling logic so data registers correctly (currently listed as "does not work" on the live board).

---

## 🤝 Contributions

Feel free to open an issue or submit a pull request if you find broken links, formatting issues, or want to contribute new practice modules to the lessons portal!
