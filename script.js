const relationshipStart = new Date(2026, 6, 11, 20, 30, 0);
const memoryScheduleStart = new Date(2026, 8, 20);
const memoryWindowDays = 4;
const dayInMs = 24 * 60 * 60 * 1000;

const memoryImage = document.getElementById('memory-image');
const memoryFallback = document.getElementById('memory-fallback');
const memoryCaption = document.getElementById('memory-caption');
const memoryDateLabel = document.getElementById('memory-date-label');
const memoryCounter = document.getElementById('memory-counter');
const toggleMediaButton = document.getElementById('toggle-media-btn');
const nextMemoryButton = document.getElementById('next-memory-btn');

let photos = [];
let currentPhotoIndex = 0;
let showingPhoto = false;

toggleMediaButton.hidden = true;
nextMemoryButton.hidden = true;
memoryImage.hidden = true;
memoryImage.removeAttribute('src');

function getMemoryFolder(date = new Date()) {
	const folders = typeof MEMORIES_FOLDERS !== 'undefined' ? MEMORIES_FOLDERS : [];
	if (!folders.length) return null;

	const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
	const scheduleStart = Date.UTC(
		memoryScheduleStart.getFullYear(),
		memoryScheduleStart.getMonth(),
		memoryScheduleStart.getDate()
	);
	const elapsedDays = Math.max(0, Math.floor((today - scheduleStart) / dayInMs));
	const windowIndex = Math.floor(elapsedDays / memoryWindowDays);
	return folders[windowIndex % folders.length];
}

function showText() {
	showingPhoto = false;
	memoryImage.hidden = true;
	memoryImage.removeAttribute('src');
	memoryFallback.style.display = 'flex';
	memoryCaption.textContent = '';
	toggleMediaButton.textContent = 'Show photo';
	toggleMediaButton.hidden = photos.length === 0;
	nextMemoryButton.hidden = true;
	if (photos.length) memoryCounter.textContent = `${currentPhotoIndex + 1} / ${photos.length}`;
}

function showPhoto(index) {
	if (!photos.length) return;

	currentPhotoIndex = index % photos.length;
	showingPhoto = true;
	const photo = photos[currentPhotoIndex];
	memoryImage.src = photo.image;
	memoryImage.alt = photo.title || 'Memory photo';
	memoryImage.hidden = false;
	memoryFallback.style.display = 'none';
	memoryCaption.textContent = photo.description || '';
	memoryCounter.textContent = `${currentPhotoIndex + 1} / ${photos.length}`;
	toggleMediaButton.textContent = 'Show text';
	toggleMediaButton.hidden = false;
	nextMemoryButton.hidden = photos.length <= 1;
}

async function loadMemoryText(folder) {
	memoryCaption.textContent = '';
	try {
		const response = await fetch(`memories/${encodeURIComponent(folder)}/summary.md`);
		if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

		const lines = (await response.text()).trim().split(/\r?\n/);
		const heading = lines[0].startsWith('#') ? lines.shift().replace(/^#+\s*/, '') : '';
		const message = lines.join('\n').trim();
		memoryFallback.replaceChildren();

		if (heading) {
			const title = document.createElement('strong');
			title.textContent = heading;
			memoryFallback.append(title);
		}
		const paragraph = document.createElement('p');
		paragraph.textContent = message || 'No message available for this memory yet.';
		memoryFallback.append(paragraph);
	} catch (error) {
		console.warn(`Could not load the text for memory ${folder}.`, error);
		memoryFallback.textContent = 'The text for this memory could not be loaded.';
	}

	memoryFallback.style.display = 'flex';
}

async function loadMemory() {
	const folder = getMemoryFolder();
	if (!folder) {
		memoryFallback.textContent = 'No memories are available.';
		return;
	}

	const displayDate = new Date(`${folder}T12:00:00`);
	memoryDateLabel.textContent = `${displayDate.getMonth() + 1}/${displayDate.getDate()}`;

	try {
		const response = await fetch('memories.json');
		if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
		const schedule = await response.json();
		photos = (schedule[folder] || []).filter(photo => photo && typeof photo.image === 'string' && photo.image.trim());
	} catch (error) {
		console.warn('Could not load memories.json.', error);
	}

	await loadMemoryText(folder);
	if (!photos.length) {
		memoryCounter.textContent = '0 / 0';
		return;
	}

	if (!memoryFallback.textContent.trim() || memoryFallback.textContent.includes('could not be loaded')) {
		memoryFallback.textContent = photos[0].description || 'No text available for this memory.';
	}
	toggleMediaButton.hidden = false;
}

toggleMediaButton.addEventListener('click', () => {
	if (showingPhoto) {
		showText();
	} else {
		showPhoto(currentPhotoIndex);
	}
});

nextMemoryButton.addEventListener('click', () => {
	showPhoto((currentPhotoIndex + 1) % photos.length);
});

memoryImage.addEventListener('error', () => {
	console.warn(`Could not load memory photo: ${memoryImage.src}`);
	memoryImage.hidden = true;
	memoryFallback.style.display = 'flex';
	toggleMediaButton.hidden = true;
	nextMemoryButton.hidden = true;
	showingPhoto = false;
});

function updateElapsedTime() {
	const now = new Date();
	const values = { months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };

	if (now >= relationshipStart) {
		let months = (now.getFullYear() - relationshipStart.getFullYear()) * 12
			+ now.getMonth() - relationshipStart.getMonth();
		let monthStart = new Date(relationshipStart);
		monthStart.setMonth(relationshipStart.getMonth() + months);
		if (monthStart > now) months -= 1;
		monthStart = new Date(relationshipStart);
		monthStart.setMonth(relationshipStart.getMonth() + months);

		let days = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
			- Date.UTC(monthStart.getFullYear(), monthStart.getMonth(), monthStart.getDate())) / dayInMs);
		const dayStart = new Date(monthStart);
		dayStart.setDate(dayStart.getDate() + days);
		if (dayStart > now) days -= 1;
		dayStart.setDate(monthStart.getDate() + days);

		const remaining = now - dayStart;
		values.months = months;
		values.days = days;
		values.hours = Math.floor(remaining / (60 * 60 * 1000));
		values.minutes = Math.floor((remaining / (60 * 1000)) % 60);
		values.seconds = Math.floor((remaining / 1000) % 60);
	}

	for (const [unit, value] of Object.entries(values)) {
		document.getElementById(unit).textContent = String(value).padStart(2, '0');
	}
}

loadMemory();
updateElapsedTime();
setInterval(updateElapsedTime, 1000);
