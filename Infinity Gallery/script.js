gsap.registerPlugin(ScrollTrigger);

const cardContainer = document.querySelector('.cards');
const bgImages = [document.getElementById('bg1'), document.getElementById('bg2')];
let currentBgIndex = 0;
const totalCards = 16;
const imageUrls = [];

for (let i = 0; i < totalCards; i++) {
    const li = document.createElement('li');
    li.className = 'card';
    // Added random query to ensure unique images
    const imgUrl = `https://picsum.photos/600/900?random=${i + 500}`;
    imageUrls.push(imgUrl);
    li.style.backgroundImage = `url(${imgUrl})`;
    li.innerHTML = `
                <div class="card-content">
                    <span class="card-num">Item ${i + 1}</span>
                    <h3 class="card-title">Exhibit ${i + 1}</h3>
                </div>
            `;
    cardContainer.appendChild(li);
}

bgImages[0].style.backgroundImage = `url(${imageUrls[0]})`;

window.onload = () => {
    setTimeout(() => { document.querySelector('.loader').style.opacity = 0; }, 500);
};

// --- ANIMATION SETUP ---
const spacing = 0.1;
const cards = gsap.utils.toArray(".cards li");
const seamlessLoop = buildSeamlessLoop(cards, spacing);

const scrub = gsap.to(seamlessLoop, {
    totalTime: 0,
    duration: 0.5,
    ease: "power1.out",
    paused: true
});

let iteration = 0;
let activeCardIndex = 0;

const trigger = ScrollTrigger.create({
    start: 0,
    end: "+=6000",
    pin: ".gallery",
    scrub: 1,
    onUpdate(self) {
        if (self.progress === 1 && self.direction > 0 && !self.wrapping) {
            wrapForward(self);
        } else if (self.progress < 1e-5 && self.direction < 0 && !self.wrapping) {
            wrapBackward(self);
        } else {
            const scrubTime = (iteration + self.progress) * seamlessLoop.duration();
            const snappedTime = gsap.utils.snap(spacing, scrubTime);
            scrub.vars.totalTime = snappedTime;
            scrub.invalidate().restart();
            self.wrapping = false;
            checkActiveCard(scrubTime);
        }
    }
});

function checkActiveCard(time) {
    const totalDuration = seamlessLoop.duration();
    const progress = (time % totalDuration) / totalDuration;
    let index = Math.round(progress * totalCards) % totalCards;
    if (index < 0) index = totalCards + index;

    if (index !== activeCardIndex) {
        activeCardIndex = index;
        updateBackground(imageUrls[index]);
        updateActiveCardClass(index);
    }
}

function updateActiveCardClass(index) {
    cards.forEach((c, i) => {
        if (i === index) c.classList.add('active');
        else c.classList.remove('active');
    });
}

function updateBackground(url) {
    const nextBgIndex = (currentBgIndex + 1) % 2;
    const nextBg = bgImages[nextBgIndex];
    const currentBg = bgImages[currentBgIndex];

    // Preload image to prevent mobile flickering
    const img = new Image();
    img.src = url;
    img.onload = () => {
        nextBg.style.backgroundImage = `url(${url})`;
        nextBg.classList.add('active');
        currentBg.classList.remove('active');
        currentBgIndex = nextBgIndex;
    }
}

function wrapForward(trigger) {
    iteration++;
    trigger.wrapping = true;
    trigger.scroll(trigger.start + 1);
}

function wrapBackward(trigger) {
    iteration--;
    if (iteration < 0) {
        iteration = 9;
        seamlessLoop.totalTime(seamlessLoop.totalTime() + seamlessLoop.duration() * 10);
        scrub.pause();
    }
    trigger.wrapping = true;
    trigger.scroll(trigger.end - 1);
}

function scrubTo(totalTime) {
    let progress = (totalTime - seamlessLoop.duration() * iteration) / seamlessLoop.duration();
    if (progress > 1) {
        wrapForward(trigger);
    } else if (progress < 0) {
        wrapBackward(trigger);
    } else {
        trigger.scroll(trigger.start + progress * (trigger.end - trigger.start));
    }
}

// --- CONTROLS & TOUCH ---
document.querySelector(".next").addEventListener("click", () => scrubTo(scrub.vars.totalTime + spacing));
document.querySelector(".prev").addEventListener("click", () => scrubTo(scrub.vars.totalTime - spacing));

// Swipe Detection for Mobile
let touchStartX = 0;
let touchEndX = 0;
const gallery = document.querySelector('.gallery');

gallery.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

gallery.addEventListener('touchend', e => {
    touchEndX = e.changedTouches[0].screenX;
    handleSwipe();
}, { passive: true });

function handleSwipe() {
    const limit = 50; // Min distance to be considered a swipe
    if (touchStartX - touchEndX > limit) {
        // Swipe Left (Next)
        scrubTo(scrub.vars.totalTime + spacing);
    }
    if (touchEndX - touchStartX > limit) {
        // Swipe Right (Prev)
        scrubTo(scrub.vars.totalTime - spacing);
    }
}

function buildSeamlessLoop(items, spacing) {
    let overlap = Math.ceil(1 / spacing),
        startTime = items.length * spacing + 0.5,
        loopTime = (items.length + overlap) * spacing + 1,
        rawSequence = gsap.timeline({ paused: true }),
        seamlessLoop = gsap.timeline({
            paused: true,
            repeat: -1,
            onRepeat() {
                this._time === this._dur && (this._tTime += this._dur - 0.01);
            }
        }),
        l = items.length + overlap * 2,
        time = 0,
        i, index, item;

    gsap.set(items, { xPercent: 400, autoAlpha: 0, scale: 0 });

    // Check if mobile to disable blur (performance)
    const isMobile = window.innerWidth < 768;
    const blurVal = isMobile ? "0px" : "4px";

    for (i = 0; i < l; i++) {
        index = i % items.length;
        item = items[index];
        time = i * spacing;

        rawSequence.fromTo(item,
            { scale: 0.5, autoAlpha: 0.3, zIndex: 1, filter: `blur(${blurVal})` },
            {
                scale: 1.5, autoAlpha: 1, zIndex: 100, filter: "blur(0px)",
                duration: 0.5, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false
            },
            time
        )
            .fromTo(item,
                { xPercent: 450 },
                { xPercent: -450, duration: 1, ease: "none", immediateRender: false },
                time
            );

        i <= items.length && seamlessLoop.add("label" + i, time);
    }

    rawSequence.time(startTime);
    seamlessLoop.to(rawSequence, {
        time: loopTime,
        duration: loopTime - startTime,
        ease: "none"
    }).fromTo(rawSequence, { time: overlap * spacing + 1 }, {
        time: startTime,
        duration: startTime - (overlap * spacing + 1),
        immediateRender: false,
        ease: "none"
    });
    return seamlessLoop;
}
