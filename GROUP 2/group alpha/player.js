const $ = (sel) => document.querySelector(sel);

// Demo tracks (public URLs). Replace with your own files/URLs.
// If you host locally, use paths like: "./assets/song1.mp3"
const playlist = [
  {
    title: "Sample Track 1",
    artist: "Demo Artist",
    src: "https://www2.cs.uic.edu/~i101/SoundFiles/StarWars3.wav"
  },
  {
    title: "Sample Track 2",
    artist: "Demo Artist",
    src: "https://www2.cs.uic.edu/~i101/SoundFiles/ImperialMarch60.wav"
  },
  {
    title: "Sample Track 3",
    artist: "Demo Artist",
    src: "https://www2.cs.uic.edu/~i101/SoundFiles/CantinaBand60.wav"
  }
];

const audio = $("#audio");
const playBtn = $("#playBtn");
const prevBtn = $("#prevBtn");
const nextBtn = $("#nextBtn");

const trackTitleEl = $("#trackTitle");
const trackArtistEl = $("#trackArtist");
const trackBadgeEl = $("#trackBadge");

const seekEl = $("#seek");
const currentTimeEl = $("#currentTime");
const durationEl = $("#duration");

const volumeEl = $("#volume");
const muteBtn = $("#muteBtn");

const trackListEl = $("#trackList");
const playlistCountEl = $("#playlistCount");

let currentIndex = 0;
let isUserSeeking = false;

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setPlayButtonState() {
  if (audio.paused) {
    playBtn.textContent = "▶️";
    playBtn.title = "Play";
  } else {
    playBtn.textContent = "⏸️";
    playBtn.title = "Pause";
  }
}

function setActiveTrackUI() {
  const items = trackListEl.querySelectorAll(".tracklist__item");
  items.forEach((li) => {
    const idx = Number(li.dataset.index);
    li.classList.toggle("is-active", idx === currentIndex);
  });
}

function loadTrack(index, { autoplay = true } = {}) {
  const track = playlist[index];
  if (!track) return;

  currentIndex = index;
  audio.src = track.src;
  audio.load();

  trackTitleEl.textContent = track.title;
  trackArtistEl.textContent = track.artist;
  trackBadgeEl.textContent = `Track ${index + 1} / ${playlist.length}`;

  setActiveTrackUI();
  seekEl.value = "0";
  currentTimeEl.textContent = "0:00";
  durationEl.textContent = "0:00";

  if (autoplay) {
    audio
      .play()
      .then(() => setPlayButtonState())
      .catch(() => {
        // Some browsers may block autoplay; user can press play.
        setPlayButtonState();
      });
  }
}

function renderPlaylist() {
  playlistCountEl.textContent = `${playlist.length} tracks`;

  trackListEl.innerHTML = "";
  playlist.forEach((t, idx) => {
    const li = document.createElement("li");
    li.className = "tracklist__item";
    li.dataset.index = String(idx);
    li.tabIndex = 0;

    li.innerHTML = `
      <div class="tracklist__left">
        <div class="play-icon" aria-hidden="true">🎵</div>
        <div class="tracklist__text">
          <div class="tracklist__name">${t.title}</div>
          <div class="tracklist__sub">${t.artist}</div>
        </div>
      </div>
      <div class="tracklist__right">${idx + 1}</div>
    `;

    li.addEventListener("click", () => loadTrack(idx, { autoplay: true }));
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        loadTrack(idx, { autoplay: true });
      }
    });

    trackListEl.appendChild(li);
  });

  setActiveTrackUI();
}

function setVolumeUI() {
  const vol = Number(volumeEl.value) / 100;
  audio.volume = vol;
  const muted = vol === 0;
  muteBtn.textContent = muted ? "🔇 Unmute" : "🔊 Mute";
}

// --- Events ---
playBtn.addEventListener("click", () => {
  if (audio.paused) {
    audio
      .play()
      .then(() => setPlayButtonState())
      .catch(() => setPlayButtonState());
  } else {
    audio.pause();
    setPlayButtonState();
  }
});

prevBtn.addEventListener("click", () => {
  const next = (currentIndex - 1 + playlist.length) % playlist.length;
  loadTrack(next, { autoplay: true });
});

nextBtn.addEventListener("click", () => {
  const next = (currentIndex + 1) % playlist.length;
  loadTrack(next, { autoplay: true });
});

audio.addEventListener("loadedmetadata", () => {
  durationEl.textContent = formatTime(audio.duration);
});

audio.addEventListener("timeupdate", () => {
  if (isUserSeeking) return;
  const duration = audio.duration || 0;
  if (!duration) {
    currentTimeEl.textContent = formatTime(audio.currentTime);
    return;
  }

  currentTimeEl.textContent = formatTime(audio.currentTime);

  // Seek slider maps 0..1000 to 0..duration
  const ratio = audio.currentTime / duration;
  seekEl.value = String(Math.round(ratio * 1000));
});

audio.addEventListener("play", () => setPlayButtonState());
audio.addEventListener("pause", () => setPlayButtonState());

audio.addEventListener("ended", () => {
  const next = (currentIndex + 1) % playlist.length;
  loadTrack(next, { autoplay: true });
});

seekEl.addEventListener("input", () => {
  isUserSeeking = true;
  const duration = audio.duration || 0;
  if (!duration) return;

  const ratio = Number(seekEl.value) / 1000;
  const time = ratio * duration;
  currentTimeEl.textContent = formatTime(time);
});

seekEl.addEventListener("change", () => {
  const duration = audio.duration || 0;
  if (!duration) {
    isUserSeeking = false;
    return;
  }

  const ratio = Number(seekEl.value) / 1000;
  audio.currentTime = ratio * duration;
  isUserSeeking = false;
});

volumeEl.addEventListener("input", () => {
  setVolumeUI();
});

muteBtn.addEventListener("click", () => {
  const vol = Number(volumeEl.value);
  if (vol === 0) {
    volumeEl.value = "80";
  } else {
    volumeEl.value = "0";
  }
  setVolumeUI();
});

// --- Init ---
renderPlaylist();
volumeEl.value = "80";
setVolumeUI();
loadTrack(0, { autoplay: false });
setPlayButtonState();

