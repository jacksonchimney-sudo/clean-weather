# Clean Weather

A clean, ad-free weather app built with Vite and React. Default location: Winsted, CT.

Live data comes from Open-Meteo for weather, search, and air quality, RainViewer for radar frames, and Esri for the radar base map and state boundaries.

## Start fresh on GitHub (no duplicate files)

1. Delete the old repository: open it on GitHub, go to Settings, scroll to the Danger Zone, choose Delete this repository, and confirm.
2. Create a brand new empty repository. Do not add a README, .gitignore, or license on GitHub, because those extra files cause duplicates and conflicts.
3. Unzip this project on your computer.
4. In the new empty repository, choose "uploading an existing file".
5. Upload the CONTENTS of the unzipped folder, not the folder itself and not the zip file. The repository root must show package.json, index.html, vite.config.js, vercel.json, README.md, and the src folder.
6. Commit the upload.

If you see files ending in _1, _2, and so on, stop. That means old files are still in the repository. Delete the repository and start again with an empty one.

## Deploy on Vercel

1. In Vercel, choose Add New, then Project.
2. Import the new GitHub repository.
3. Root Directory must be ./ (the repository root). Do not pick a subfolder.
4. Framework Preset: Vite. Build Command: npm run build. Output Directory: dist.
5. Click Deploy.

If Vercel still points at the old repository or old project, delete that Vercel project first (Project Settings, then Delete Project), then import the new repository fresh.
