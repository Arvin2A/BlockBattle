// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import Phaser from 'phaser';
import { addSettingsButton } from '../ui/settings.js';
import { showAchievementToasts } from '../ui/achievementsMenu.js';
import { takeUnlocksReachedOnLoad } from '../achievements.js';
import { RELEASE_STAGES } from '../releaseStages.js';

import { changeBotMode, simulationMode } from "../gameSettings.js";
import { preloadMenu } from "./GameScene/preload.js";
import { fadeOutTo, slideInFromSides } from "./transitions.js";
import { fetchServerStatus, getServerName, isOnlineConfigured, takeInviteFromUrl } from "../mp/serverConfig.js";
import { FONTS, COLORS, HEX, textStyle } from "../ui/theme.js";
import { clipScrollablePanel } from "../ui/clipScroll.js";
import { withWarning } from "../ui/warnings.js";
import { getNavigationBounds, wrapIndex, moveSelection, createNavigationBox, moveNavigationBox, getConnectedControllers, getMenuGamepadInput} from "../navigation.js"
var currentControllers = [];
var primaryController = null;
var navBox = null;
var layout = []
var selectedIndex = 0;
var previousInput = {};
const CHANGELOG_VERSION = "2026-12-29-4";
const CHANGELOG_CHAPTERS = RELEASE_STAGES;
const CHANGELOG_TAB = { y: 100, height: 34 };
const CHAPTER_SELECT = { x: 370, width: 360, olderX: 150, newerX: 590, arrowWidth: 44, upcomingX: 760, upcomingWidth: 180 };

function updateDay(update) {
    const [month, day, year] = update.date.split("/");
    return `20${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function chapterOf(update) {
    const day = updateDay(update);
    return CHANGELOG_CHAPTERS.find(chapter => day >= chapter.from) ?? CHANGELOG_CHAPTERS[CHANGELOG_CHAPTERS.length - 1];
}

function chapterTabs(updates, upcoming) {
    return [
        ...CHANGELOG_CHAPTERS.map(chapter => ({
            label: chapter.label,
            updates: updates.filter(update => chapterOf(update) === chapter)
        })),
        { label: "UPCOMING", entries: upcoming }
    ];
}
const ONLINE_STATUS_REFRESH_MS = 10000;
const MIN_VERSION_COLOR_BRIGHTNESS = 170;

function getVersionColor(version) {
    const [year, month, day, update] = version.split("-").map(Number);

    const hash =
        day * 73856093 ^
        update * 19349663 ^
        month * 83492791 ^
        year * 2654435761;

    // Mix the hash into RGB channels.
    let h = hash >>> 0;

    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    h = (h ^ (h >>> 16)) >>> 0;

    const r = (h >>> 16) & 0xFF;
    const g = (h >>> 8) & 0xFF;
    const b = h & 0xFF;

    const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    let lift;
    if (brightness < MIN_VERSION_COLOR_BRIGHTNESS) {
        lift = (MIN_VERSION_COLOR_BRIGHTNESS - brightness) / (255 - brightness);
    } else {
        lift = 0;
    }

    return `#${[r, g, b]
        .map(v => Math.round(v + (255 - v) * lift).toString(16).padStart(2, "0"))
        .join("")}`;
}

const changelogColor = getVersionColor(CHANGELOG_VERSION);const CHANGELOG_STORAGE_KEY = "blockBattleSeenChangelog";

function bulletParagraphs(text) {
    return text.split("\n").map((line, index) => {
        const trimmed = line.trimStart();
        if (index === 0 || trimmed === line || trimmed.startsWith("-")) return line;
        return `- ${trimmed}`;
    }).join("\n");
}

const LINK_STYLE = { color: "#7ec8ff", dragTolerance: 10, underline: { thickness: 1, offset: 3 } };
const LINK_PATTERN = /(?:https?:\/\/[^\s]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?)/gi;
const LINK_TRAILING = /[.,;:!?)]+$/;

function linkTarget(text) {
    if (/^https?:\/\//i.test(text)) return text;
    if (text.includes("@")) return `mailto:${text}`;
    return `https://${text}`;
}

function linkify(text) {
    const links = [];
    const tagged = text.replace(LINK_PATTERN, match => {
        const trailing = match.match(LINK_TRAILING)?.[0] ?? "";
        const link = match.slice(0, match.length - trailing.length);
        const key = `link${links.length}`;
        links.push(linkTarget(link));
        return `[area=${key}][color=${LINK_STYLE.color}][u]${link}[/u][/color][/area]${trailing}`;
    });
    return { tagged, links };
}

function addLinkText(scene, x, y, text, style, clickBounds = null) {
    const { tagged, links } = linkify(text);
    const label = scene.rexUI.add.BBCodeText(x, y, tagged, { ...style, underline: { color: LINK_STYLE.color, ...LINK_STYLE.underline }, interactive: links.length > 0 });
    if (links.length === 0) return label;
    label.on("areaover", () => scene.input.setDefaultCursor("pointer"));
    label.on("areaout", () => scene.input.setDefaultCursor("default"));
    label.on("areaclick", (key, pointer) => {
        if (pointer.getDistance() > LINK_STYLE.dragTolerance) return;
        if (clickBounds && !clickBounds().contains(pointer.x, pointer.y)) return;
        const link = links[Number(key.replace("link", ""))];
        if (link) window.open(link, "_blank");
    });
    label.once("destroy", () => scene.input?.setDefaultCursor("default"));
    return label;
}

export class MenuScene extends Phaser.Scene {
    //load the menu scene which is just a cool background image we made
    //its also has the start button, initiating the game when clicked
    constructor() {
        super({ key: 'MenuScene' });
    }

    preload() {
        preloadMenu.call(this);
    }

    create() {
        let invite;
        if (isOnlineConfigured()) {
            invite = takeInviteFromUrl();
        } else {
            invite = null;
        }
        if (invite) {
            changeBotMode(false);
            let startArg;
            if (invite.code) {
                startArg = { autoJoin: invite.code };
            } else {
                startArg = { notice: invite.error };
            }
            this.scene.start('OnlineLobbyScene', startArg);
            return;
        }
        this.cameras.main.fadeIn(200, 0, 0, 0);
        addSettingsButton(this);
        showAchievementToasts(this, takeUnlocksReachedOnLoad(), { delay: 600 });
        const bg = this.add.image(500, 300, 'menuBackground');
        bg.setDisplaySize(this.scale.width, this.scale.height);
        // Create menu UI elements here
        const fade = this.add.image(500, 300, 'uifade');
        fade.setDisplaySize(this.scale.width, this.scale.height);
        currentControllers = getConnectedControllers(this);
        primaryController = currentControllers[0] ?? null;


        navBox = null;
        layout = [];
        selectedIndex = 0;
        previousInput = {};
        this.input.topOnly = false;

        const changelogUpdates = [
            {
                name: "SAND ROCKMAN",
                date: "12/11/26",
                entries: [
                    {
                        title: "HAWK GRAB",
                        body: "You can SMACK DOWN people in midair now. Press down in the air when you're right next to someone to grab them, and you keep all your movement while you hold on. After 1.5 seconds, or whenever you press attack or down, you throw them straight down until they hit the ground or the blast zone.\n\n Get close to the ground while holding them and it turns into a regular SMACK DOWN. The range is tiny and getting hit makes you let go, so it takes some practice.\n\n The regular SMACK DOWN reaches a bit further below you too."
                    },
                    {
                        title: "COMBOS CONNECT",
                        body: "Land the first hit of a combo and the rest of it won't whiff anymore, even if they slide out of reach. Just keep swinging toward them before the combo resets.\n\n They can still block, and walls still get in the way."
                    },
                    {
                        title: "PERFECT BLOCK STARS",
                        body: "Land a perfect block and stars circle over the attacker's head for as long as they're stunned. If you see stars, go hit them."
                    },
                    {
                        title: "EASIER UPPERCUTS",
                        body: "UPPERCUTS reach way further down now, so finishing a combo with one actually connects when they're right in front of you or a little below.\n\n You can't chain them forever though. Start another combo within 0.4 seconds of recovering from an UPPERCUT and the last hit is a normal finisher, even if you aim up."
                    },
                    {
                        title: "BETTER THUMBSTICK",
                        body: "The thumbstick on phones follows your thumb now when it slides past the edge, so switching directions doesn't take a huge drag back across the screen.\n\n Straight up and down are easier to hit too, so you won't walk sideways by accident when you're trying to jump or attack down."
                    },
                    {
                        title: "GUNMAN EXPLOSION SHOT",
                        body: "You pick when GUNMAN's explosion shot goes off now. Hold attack to land up to 5 shots before it explodes, or let go early and it fires right away. The earlier you let go, the harder it launches, but the longer you're stuck reloading, up to an extra second. The reload sound slows down to match.\n\n It also launches people harder the more KB they have, like everyone else's big hits, so it can KO.\n\n Charged bursts lock on too. Land the first shot and he aims the rest right at them, but the shots after the first only do half damage.\n\n GUNMAN is harder to bully up close too. Nothing can hit him while GUN SMACK comes out, and his shots don't knock people out of their stun anymore."
                    },
                    {
                        title: "FEWER UNBLOCKABLES",
                        body: "Most moves that used to go right through block can be blocked now, like LONGSWORD's lunges, DEMOLITIONIST's slams and TRAPPER's net. Only SMACK DOWN, HOOKER's grab and QUICKSLAM's second slam always go through. LONGSWORD's QUICK DRAW does too, unless you perfect block it, so you have to call it right before he draws. HOOKER's grab winds up a little longer to make up for it.\n\n The ones that wind up first, like the lunges and DEMOLITIONIST's slams, can be perfect blocked, but only if you block in the last 85ms before they hit. Block too early and melee ones only get shoved away instead of stunned, and it takes a bigger bite out of your shield. Perfect blocks don't cost any shield now, against anything.\n\n Blocking QUICKSLAM's first slam gets you squashed flat and bounced away, but it barely hurts and SLEDGEHAMMER can't follow it up. LONGSWORD's block still stops it.\n\n Every fighter's hits wear shields down faster, and shields refill slower for everybody, so you can't hide behind one forever. LONGSWORD's shield isn't weaker than everyone else's anymore, but it doesn't refill quicker either."
                    },
                    {
                        title: "HOOKER GRAB",
                        body: "HOOKER's grab comes out a lot faster now, and he doesn't have to block something first. His SMACK DOWN is back to the normal one everybody has.\n\n Turn around while HOOKER is spinning someone and he flings them out the side you're facing. They used to bounce off him and go the wrong way."
                    },
                    {
                        title: "SAFER BLOCKS",
                        body: "Holding your block up early gets you real space now. The attacker is always popped up and shoved away, even off a regular swing, and they're stunned a bit longer.\n\n Nothing can hit you for a split second after you block, as long as your shield doesn't break. Chainsaws and mowers still grind right through it."
                    },
                    {
                        title: "FASTER DOUBLE LUNGE",
                        body: "LONGSWORD's DOUBLE LUNGE winds up in half the time of the side LUNGE, and both hits together do half its damage. It still sends them just as far."
                    },
                    {
                        title: "TIMED BLOCKS",
                        body: "Blocking is all about timing now. Put your block up right as a melee hit comes in and the attacker gets stunned for a long time, and the closer you cut it, the longer the stun.\n\n Hold your block up early and you don't get the stun. The hit bounces off and shoves the attacker away instead, harder the more it would have launched you.\n\n LONGSWORD's block works the same as before."
                    },
                    {
                        title: "DAGGER QUICKSTEP",
                        body: "DAGGER's QUICKSTEP comes out faster, but he can only do it twice before he lands."
                    },
                    {
                        title: "FASTER SMACK DOWN",
                        body: "SMACK DOWN's grab comes out more than twice as fast. The window to cancel it into a light attack is shorter to match."
                    },
                    {
                        title: "CPU GUNMAN",
                        body: "CPU GUNMAN doesn't hang in the air forever anymore. If he's been up there too long he heads for the ground, then backs off and waits for you to come down instead of jumping up at you."
                    },
                    {
                        title: "LANDSCAPER GRASS SHOTS",
                        body: "Cutting grass is an attack for LANDSCAPER now. Every grass he cuts leaves a clipping behind, and half a second after his last cut they all zoom at the nearest enemy one after another. Each does 1%, and each one that lands stuns a little longer than the last.\n\n Cutting more grass makes them wait longer, so he has to stop cutting to let them fly. LAWNMOWER doesn't get this one."
                    },
                    {
                        title: "LAWNMOWER CLIPPINGS",
                        body: "LAWNMOWER's CLIPPINGS push people away now instead of slowing them down so he can run them over. They don't stun, don't slow and don't take your double jump, but each one does 1% and every 2 that land shove you back.\n\n Clippings that miss curve down to the ground instead of disappearing, so they can still hit you on the way, and he can store 80 of them now. CPU LAWNMOWER uses them to shove you off the stage, or to stop you when you swing at him up close."
                    },
                    {
                        title: "DEMOLITIONIST CROWBAR WALL",
                        body: "DEMOLITIONIST's planted crowbar is a wall now, and nothing can break it. Everyone else has to jump over it, and it stops their swings and shots while he walks and punches right through.\n\n Knock someone into it and they bounce off. It goes away when he picks the crowbar up or calls it back."
                    },
                    {
                        title: "BLOCK PUNISHES",
                        body: "Blocking a melee hit gives you a real punish now. Until their block stun runs out, your melee hits reach them from any distance, so getting pushed apart doesn't save them.\n\n You have to swing toward them, or up or down. Swinging the other way still misses, and so do projectiles that wouldn't have hit anyway."
                    },
                    {
                        title: "LANDSCAPER SEEDS",
                        body: "LANDSCAPER's seeds grow grass every time they land now. Some of them used to sink into the platform and disappear.\n\n They also fly in random arcs instead of the same neat fan every time."
                    },
                    {
                        title: "LONGSWORD LUNGE",
                        body: "LONGSWORD's LUNGE and DOUBLE LUNGE can only be perfect blocked right before they hit. He can't be hit once the side LUNGE takes off, staying untouchable for a moment after it ends.\n\n The catch: the side LUNGE's windup is a lot longer, both can still be punished, and he can't swing for a moment after the side LUNGE."
                    },
                    {
                        title: "3 AND 4 PLAYER HIT FREEZE",
                        body: "In 3 and 4 player matches, landing a hit no longer freezes the whole screen. Only the fighter who got hit and the one who hit them pause, along with things they've got going like thrown weapons and spins, so everyone else keeps fighting."
                    },
                    {
                        title: "SLATE SKEWER",
                        body: "SLATE's ground SLIDE doesn't shove people away anymore. The dagger comes out a little earlier, skewers them for 7% and carries them along with you for the rest of the slide. They're stuck on it, so jumping won't get them off.\n\n When the dagger pulls back in, they get flung off with the normal SLIDE hit and PLUNGED, so you pick where to drop them."
                    },
                    {
                        title: "THUMBSTICK UP AND DOWN",
                        body: "On phones the thumbstick moves you up and down again, so you jump, drop and downslam with it instead of separate buttons. The up and down buttons are gone.\n\n Block sits on the right with your other buttons now, next to A and S, so your thumb on the stick never has to reach for it."
                    },
                    {
                        title: "NEW MOVE NAMES",
                        body: "Specials are called abilities now: NEUTRAL, SIDE, UP and DOWN ABILITY. They're your big committal moves, so the name fits better. Tilts are called light attacks now too, matching the LIGHT ATKS setting. Nothing about how any of them play has changed.\n\n The settings show your ability key as ABIL, and every fighter's info uses the new names."
                    },
                    {
                        title: "SPEARFISH",
                        body: "TRAPPER's SPEARFISH doesn't just fling them off the end anymore. After the flurry of stabs FISHERMAN squashes into a thin streak and zooms down and forward past them, then pops back into shape.\n\n The final slash lands right after and uppercuts them, and they tumble 1.5x longer than a normal uppercut, so there's time to chase. Hitting the ground stops them dead and stuns them a little longer, same as GUN SMACK.\n\n Slash effects are a clean white streak now instead of red, and RISING FLURRY's slashes alternate between small and big."
                    },
                    {
                        title: "DAGGER UP AND DOWN ABILITIES",
                        body: "DAGGER finally has ways to KO. His old diagonal DASH is gone and both directions do something new.\n\n RISING FLURRY (up ability): he spins straight up stabbing, carrying anyone he catches up with him, and the last stab launches them off the top at high damage. It's also a big recovery boost, once per jump.\n\n DIVE STAB (down ability): he dives blade-first at a steep angle. Catch someone in the air and they get spiked straight down, which is deadly off stage. Land next to someone and the impact pops them up so you can keep the combo going."
                    },
                    {
                        title: "SLATE SLIDE",
                        body: "SLATE's SLIDE only has one hit now, the dagger stab that PLUNGES them. The shove at the start of the slide is gone, so it doesn't knock people out of range before the stab can land.\n\n Starting a SLIDE on the ground has a windup now. ROCKMAN gets squashed flat and rocks back and forth on his corners like a glass set down on a table, faster and smaller each time, then settles and rockets off twice as fast as a SLIDE in the air, popping back into shape as he goes. Nothing can hit him during the windup.\n\n SLEDGEHAMMER can't get stuck anymore. Getting hit while recovering from a missed side or down ability could leave him unable to attack for the rest of the match."
                    },
                    {
                        title: "GUNMAN REWORK",
                        body: "GUNMAN's only variant is called CHARGER now, and his TRICKSHOT is now POWER SHOT. The gun charges pointing the way you pressed and fires that same way, instead of whipping around and shooting behind him. No more guessing which way the beam is about to go, for him or for whoever he's aiming at. Up shoots up and down shoots down now.\n\n The SHOTGUN is gone. His new neutral ability is GUN SMACK: he flips his pistol upside down and smacks it down in front of him, and it comes down faster the further it swings. It only reaches up close, but it squashes people flat and knocks them away, so he finally has an answer when someone gets in his face. Aim up first and he smacks over his head instead, launching them even higher than an uppercut.\n\n MINI isn't for the rest of the match anymore. Right after his 10th POWER SHOT he pulls it out for 10 seconds, and you can aim it any direction while it sprays. Every 5th hit pushes and stuns, getting hit only pauses it for a moment, and when the time's up it glows red, blows up and hands his pistol back with all 10 shots."
                    },
                    {
                        title: "WATCH ANY MATCH",
                        body: "Every online match going on now shows up in BROWSE LOBBIES. Hit WATCH to spectate it live. A 1v1 can have 2 viewers, and bigger matches can have 1.\n\n If the owner resets your password, you don't get signed out anymore. Next time your game syncs, it asks you to pick a new one right on the main menu."
                    },
                    {
                        title: "STALE MOVES",
                        body: "Landing the same move over and over makes it weaker. Each copy of a move in your last 9 landed hits takes 5% off its damage and knockback, down to 60% at most.\n\n Mixing up your moves brings them back to full power, so spamming one move isn't the best plan anymore. Multi-hit moves only count once per use.\n\n SWORDMAN's push attacks keep his combo going now instead of resetting it.\n\n QUICKSLAM's slam hits through the last few frames of the swing instead of one instant, and a missed QUICKSLAM can't leave SLEDGEHAMMER stuck anymore. His swing is back to its old speed."
                    },
                    {
                        title: "SMACK DOWN REACH",
                        body: "SMACK DOWN reaches further down now, so you can grab people standing a bit below you. Its reach is a box instead of a curve, a little behind you and further in front.\n\n VERY HARD CPUs got smarter. They block more often, back off when a SLEDGEHAMMER swing is coming even if they're just outside its reach, and up close they build combos with normal hits and finish with an uppercut to keep you close. No CPU drops a combo halfway to throw out an ability anymore. Get knocked off the stage and they'll jump out after you to spike you or hit you with a down ability.\n\n The online menu says how many matches are going, not players.\n\n The desktop app shouldn't crash anymore when it's been in the background during an online match."
                    },
                    {
                        title: "SLATE ROCKFALL",
                        body: "ROCKFALL hurts SLATE a lot less per slam, up to 15% instead of up to 100%. Chaining slams without touching the ground stacks it though: 15%, then 30%, then 45%, and ROCKFALLING back into the ground after slamming someone costs him 50%.\n\n If SLIDE gets blocked, SLATE stops and gets knocked back a short way to safety instead of standing there stunned."
                    },
                    {
                        title: "SLEDGEHAMMER WALLS",
                        body: "SLEDGEHAMMER's own wall blocks his attacks again, but QUICKSLAM smashes straight through it.\n\n LONGSWORD can't attack or block while winding up a lunge, so pressing attack won't cancel it by accident anymore."
                    },
                    {
                        title: "LOBBY CHAT (its kinda experiemental)",
                        body: "The online menu has a public chat now. Hit CHAT on the online home, quick 1v1 or lobby screen to open it. Everything is picked from ready-made messages in five tabs (GENERAL, LOBBY, QUEUE, INVITE and REPLY, for agreeing or saying no to someone), and everyone in the online menu sees them.\n\n Some messages name a player or an open lobby, which you pick at the bottom. Messages that name a lobby get a JOIN button so anyone can hop straight in. Your own messages show on the right.\n\n When someone names you, a bell shows up in the top left corner of the online menu, even if you're not on the chat screen. Click it to jump to the chat.\n\n Scroll the chat with the mouse wheel or the arrows. Don't want to see someone's messages? Pick them and hit MUTE.\n\n The X on the changelog sits neatly in the corner now, with the same outline as the other buttons."
                    },
                    {
                        title: "LONGSWORD WINDUP",
                        body: "LONGSWORD's lunges are telegraphed now. LUNGE and DOUBLE LUNGE wind up first, frozen in place while he pulls his sword back.\n\n He can be hit during the windup, and getting hit cancels the lunge, so use them when there's room."
                    },
                    {
                        title: "SLEDGEHAMMER WHIFFS",
                        body: "Missing with SLEDGEHAMMER costs you now. Whiff QUICKSLAM and he's stuck for a second and a half, holding the slam before slowly hauling the hammer back up. A missed spike leaves him stuck for 0.7 seconds.\n\n DOWN SLAM is a real slam now. In the air he dives straight down, and he can't be hit until just after he lands. Anyone on the ground gets squashed flat like a pancake and stuck there, but win or miss he's stuck for a second and a half afterwards.\n\n Anyone squashed flat hides their weapon until they pop back up.\n\n He's planted while he recovers, so he won't slide and can't be shoved around, but hitting him still knocks him out of it.\n\n He also can't start a new attack or ability until the one he's doing is finished.\n\n WHIRLWIND lifts him less the longer he's been in the air, down to half height after a second and a half, so it's a worse recovery late in a jump.\n\n MALLET's TRIPLE DASH only hits along a narrow path now, without the extra reach underneath him.\n\n SIPHONING REPAIR is now just REPAIR. Each strike heals a bit more, but landing it doesn't heal extra anymore.\n\n QUICKSLAM's slam back down always lands now. It stuns a little longer, and for the same time no matter how hurt they are.\n\n HOOKER's smack down victims tumble as they float up, and the bounce actually floats slowly now, so the bat lands near the top."
                    },
                    {
                        title: "FORGOT YOUR PASSWORD",
                        body: "If you forget your account password, ask the game's owner for a temporary one. Log in with it and the game asks you to pick a new password."
                    },
                    {
                        title: "SCYTHE VAULT",
                        body: "LANDSCAPER can climb now. In the air, if the tip of his white scythe digs into a platform during GRUELING SLAM, UP REAP or WHIRL DROP, it catches and the rest of the swing levers him the other way, like pushing off with a pole.\n\n Swing it down onto a ledge and you'll haul yourself up and over. The faster the tip is moving when it catches, the harder you fly, so it takes some practice."
                    },
                    {
                        title: "HOOKER HOOKS",
                        body: "HOOKER grabs ledges with his crowbar now, from twice as far away, and reels himself in.\n\n DAGGER's up and down ability reaches a bit ahead of him again but has a narrower hitbox, and he keeps sliding instead of stopping for the slashes. Once the first slash lands, the whole combo always finishes.\n\n Dashing up with SLATE, DAGGER or TRAPPER doesn't launch you sky high anymore, and those dashes plus DOUBLE LUNGE go in a straight line no matter what you hold."
                    },
                    {
                        title: "DAGGER AND DOUBLE LUNGE",
                        body: "DAGGER's up and down ability winds up for a moment, then darts a little further than before and pierces straight through fighters. He can't be hit from the windup until just after it ends. Whoever he pierces takes 3 quick stunning slashes at the end of the dart instead of a shove, and the last one pops them up in an arc the way he's facing, stunned for up to a second.\n\n LONGSWORD's DOUBLE LUNGE has a longer, faster first lunge, but the second lunge only comes out if the first one hits. Blocking it barely scratches your shield now, and it no longer shreds shields by hitting them every frame.\n\n The dash at the end of a ledge climb doesn't shred shields anymore either. HOOKER's grab winds up twice as slow, but if you grab right after blocking a hit it comes out faster than ever."
                    },
                    {
                        title: "DEMOLITIONIST SLAMS",
                        body: "DEMOLITIONIST can't be hit while he winds up his crowbar slams on side, up and down ability, right up until the slam lands. The slams can only be perfect blocked right before they hit, and he keeps facing the way he swung for the whole move.\n\n Parry a falling SUPER PRY platform and it flies straight back at the DEMOLITIONIST who threw it.\n\n DOUBLE LUNGE has 10% less knockback. SLEDGEHAMMER can't be hit during QUICKSLAM, and his charged swing gets cancelled properly when something interrupts it instead of landing anyway. Beating a CPU in an online lobby counts toward mastery and BOT MASTER now."
                    },
                    {
                        title: "LIVE ACHIEVEMENTS",
                        body: "There's a new LIVE ACHIEVEMENTS setting, on by default. Achievements that don't care whether you win pop up the moment you finish them, right in the middle of the match, instead of waiting for the results screen. Progress you haven't finished still shows after the match like before.\n\n SECRET achievements sit at the bottom of the ALL tab now. One of them could never unlock online, and that's fixed."
                    },
                    {
                        title: "CPU MISTAKES",
                        body: "CPUs below VERY HARD don't know their exact reach anymore, so they swing a little early or a little late, and every now and then they throw an ability the wrong way. EASY fumbles the most, VERY HARD is as sharp as ever.\n\n DEMOLITIONIST CPUs only go for SUPER PRY on tall platforms, where it actually works, and skip corners hidden under another platform. Lower difficulties sometimes pass on it, hesitate, or slam right next to the crowbar."
                    },
                    {
                        title: "SECRET ACHIEVEMENTS",
                        body: "3 new SECRET category achievements have been released, let's see if you can get them...\n\n DEMOLITIONIST's TAPE PUNCH is 1.4x faster now, so the fist shoots out and winds back in quicker and he can punch more often."
                    },
                    {
                        title: "ALPHA TESTER",
                        body: "There's a new achievement in EXTRA: ALPHA TESTER. You can't earn it in a match. Make an account before PRE-BETA and it's yours, and if you already have one, you'll get it the next time you open the game.\n\n If you're signed in, anything the developer gives you shows up right away with an unlock popup, even mid-session."
                    },
                    {
                        title: "SMARTER CPUS",
                        body: "HARD and VERY HARD CPUs finally use their up and down abilities. Expect diagonal dashes at you when you jump over them and dives and drops when you're under them. VERY HARD goes further with neutral abilities too, like fish and axes thrown from range and SLATE bracing to heal when you give him space. CHAINSAW sits this one out.\n\n SLATE's SLIDE lost its last hit, so whiffing the blade doesn't hit on the way back anymore. PLUNGED lasts a second longer, but only adds 60% more knockback instead of 100%.\n\n Fighters carried by SAND's dust devils don't flicker near platforms anymore, SAND CPU wins stop disappearing from mastery when your save syncs with your account, and LANDSCAPER's alt key doesn't pull out a lawnmower anymore."
                    },
                    {
                        title: "SAND ROCKMAN",
                        body: "ROCKMAN's second variant is here: SAND, loose sand that slashes high and low. His 3rd hit hardens into a GLASS FIST that cracks and launches them hard, but the backlash knocks him around too. To unlock him, win a match as SLATE while you're at 100% KB or more.\n\n Double tap sideways to spin up a dust devil that rolls forward and carries anyone it catches. Up ability turns him into a spinning top that slows everyone it hits, and down ability crashes him into the ground, squashing him flat, and leaves a wide sinkhole that sinks and slows anyone standing in it. His neutral ability throws sandbags that turn into flimsy little walls.\n\n His slashes turn to glass in the DESERT heat ray and get soggy in the JUNGLE rain. Mastering ROCKMAN gets you gold SAND too."
                    },
                    {
                        title: "CRACKED WALLS",
                        body: "Walls don't fade out anymore when they take damage. CHAINSAW's planks and MALLET's and SLEDGEHAMMER's steel walls crack instead, and the cracks spread the more you hit them until chunks start chipping off. Break one and it goes flying off spinning, away from whoever broke it. Gold walls crack too.\n\n There's a new ACTION KEYBINDS setting: keep E, Q and R, or switch to J, K and L (L blocks). The settings menu scrolls now, so it's a lot shorter.\n\n Charged attacks reach a bit further, and the weapon swings down further out to match. LONGSWORD can't attack for a moment after DOUBLE LUNGE lands, and a neutral aerial can't catch the same fighter again right after letting them go."
                    }
                ]
            },
            {
                name: "VFX UPDATE + PATCHES",
                date: "12/07/26",
                entries: [
                    {
                        title: "DEATH RAYS ON BREAK",
                        body: "Death rays are off for now. They just don't feel that good yet, so they're coming out while they get reworked, and they'll be back once they're better. Big hits still launch like normal, you just won't get the freeze and the beam.\n\n JOYRIDE got some tuning too. The rev takes a little longer, every ram that lands makes your next JOYRIDE faster until the mower blows up, and the explosion leaves LAWNMOWER stunned for a moment after his spin. Ramming someone or a wall with it has a new crash sound now, and when it misses the engine just revs down."
                    },
                    {
                        title: "JOYRIDE",
                        body: "LAWNMOWER has a new side special while he's riding. He revs the engine while a ring closes in, then floors it forward and slowly pulls a wheelie. Blocking it doesn't help, and hitting him while he revs or drives won't stop him. Ram someone and he bounces way back, still riding, and can't do anything until he lands. The mower holds up for 2 rams, but the 3rd one blows it up under them and launches him spinning too. Miss and the wheelie slams back down and he keeps riding.\n\n LAUNCH works while riding too now: he stays on the mower the whole way up, and it blows up when the hit lands.\n\n Links and emails in the changelog can be clicked now."
                    },
                    {
                        title: "TOURNAMENT ROSTERING STARTS TODAY",
                        body: "Tournament rostering starts today. If you haven't signed up yet, do it quick: email zamanarvin@sewanhakaschools.org before the spots fill up.\n\n The two players who make it to the finals each get a digital Steam gift card."
                    },
                    {
                        title: "TRICKSHOT",
                        body: "CRAZER's RECOIL BLAST is now TRICKSHOT. He charges with the gun pointed the way you pressed, then whips it around and fires the beam straight behind him, turning to face it and slowing down for a moment.\n\n The shot doesn't push him anymore, so the dash is gone. Instead he moves faster while it charges, and he can air dodge in the middle of it with a dodge that lasts longer than usual."
                    },
                    {
                        title: "MALEVOLENT PLANTATION",
                        body: "LANDSCAPER's SOW is gone, and his new neutral special is MALEVOLENT PLANTATION, the first one you can charge. Hold it and your scythe swings back, turns red and grows up to twice as big. Land it and you slam them into the ground, and they bounce up spurting red seeds that grow MALEVOLENT GRASS. It slows anyone in it to half speed and hurts twice as much as normal grass, and it even hurts SCYTHEMAN, but cutting it heals everyone else 3%. Miss and you just throw normal seeds.\n\n LANDSCAPER doesn't grow grass by walking anymore. His hits knock a seed or two out of them instead. Grass cut resistance is halved, caps at 1.5x and resets when you lose a stock. Fully grown grass parts around whoever is standing in it, and you'll hear it every time grass hurts you.\n\n GUNMAN can charge his burst by tapping a direction then attacking, even standing still, and it only plays the reload sound once."
                    },
                    {
                        title: "HIT IMPACTS",
                        body: "Strong hits flash an impact now, and it depends on who's swinging. Blades like SWORDMAN, AXEMAN and LANDSCAPER leave a sharp, spiky one, HOOKER and TRAPPER a smaller version. Heavy hitters like MALLET, SLEDGEHAMMER, SLATE and DEMOLITIONIST leave a rounder blunt one, and they show it more often. Weak hits get a tiny one for everybody, and ANGLER's hits always do. Aerials save the big impacts for when they're over 80%. Dust also kicks up off the ground whenever something comes down hard: spikes, slams, downslams, ROCKFALL, WHIRL DROP and more.\n\n GUNMAN's charged shots burst yellow when they connect, and a blocked MALLET swing takes a lot less of your shield."
                    },
                    {
                        title: "SMACK DOWN",
                        body: "SMACK DOWN has a windup now: pressing down on the ground always reaches your arm up, even with nobody in range, and getting hit cancels it. You have to wait half a second between grabs. Land it and you hold them up for up to 2 seconds before slamming them, or press down or attack to slam early. It goes through block, so shields can't save you, only getting out of the way can. HOOKER's up and down flings swing them in a vertical circle twice now, and he can't drag people under the floor anymore. Gold ROCKMAN's PLUNGE arm and gold afterimages are actually gold now."
                    }
                ]
            },
            {
                name: "UP & DOWN SPECIALS 3RD PATCH",
                date: "12/04/26",
                entries: [
                    {
                        title: "AERIALS",
                        body: "Aerials stun a bit longer and shake whoever they hit, and neutral air is a quick 2-hit jab now that points your weapon right at them: the first hit freezes you both in the air, the second knocks them away. Back air sweeps your weapon from in front of you up over your head to behind you.\n\n Aiming up mid-combo still gets you your UPPERCUT even when a dash or hop lifted you off the ground, so LANDSCAPER's 4-hit combo can end in one."
                    },
                    {
                        title: "BLOCKING AND MORE",
                        body: "Blocking a hit doesn't freeze you anymore, so you can attack straight out of a block while they're still stuck. Letting go of block without blocking anything makes you wait a split second before attacking.\n\n LONGSWORD can turn around once mid-LUNGE by pressing the other direction, and his QUICK DRAW comes out instantly with no windup, though he stays rooted until the slash is done.\n\n HOOKER's air crowbar throw impales them now: it drives them into the ground and stuns them for a second, but he has no weapon until it flies back.\n\n GUNMAN's charged burst is all explosive shots now, and every shot comes out of the barrel with explosive ones leaving an orange trail.\n\n SLEDGEHAMMER's normal swing gets cancelled if you hit him before it comes down, but his full charged swing still goes through anything.\n\n Whoever HOOKER grabs now hangs right off the end of his crowbar instead of floating out past it."
                    }
                ]
            },
            {
                name: "UP & DOWN SPECIALS 2ND PATCH",
                date: "12/01/26",
                entries: [
                    {
                        title: "TOURNAMENT NEEDS 3 MORE",
                        body: "The tournament is back on track, we just need 3 more players to fill it. If you want in, email zamanarvin@sewanhakaschools.org and join quick before the spots are gone. The two players who make it to the finals each get a digital Steam gift card."
                    },
                    {
                        title: "UPPERCUT",
                        body: "Aim up on the 3rd hit of a combo and you do an UPPERCUT now instead of launching them straight up. Your weapon swings up and around you, and they fly up in a curve and land close by. The more KB they have, the higher and further they go, and they tumble the whole way and stay stunned for a full second. Aerials also stun longer the more KB the other fighter has, up to half a second at 100%.\n\n CHAINSAW and LAWNMOWER only reach as far as the saw or mower goes now, and you can see their hitboxes. Attacks can't go through platforms anymore unless you're in the air, and spikes never can. HOOKER's grab comes out faster. DEMOLITIONIST's punches launch harder at high KB, his charged punch reaches 1.7x as far, and he shakes his arm when the tape snaps back, which he has to wait out before attacking again. ROCKMAN's ROCKFALL spikes people hard now and shoves them along the ground instead of bouncing them up, bounces him back up off anyone it hits, and hits harder the further he drops, but a big drop hurts him too. ROCKMAN is also WEATHERPROOF, so storms, ice and the heat ray only do half as much to him. His BRACE is darker now, he sinks into the ground while braced, and pausing the game doesn't let him bank heals anymore. CHAINSAW's saw also shuts off for a moment after his up or down special launches someone, so the launch always goes through. GUNMAN's shotgun is a cone again, RECOIL BLAST charges faster, charged swings come down faster and aerials stun a little longer. Knockback resistance only cuts how much a launch grows with KB now, not the whole launch, so tough fighters can't get stuck in endless combos. HARD and VERY HARD bots can also find their way up and down platforms, planks and walls to get to you instead of waiting at the edge of the stage."
                    },
                    {
                        title: "SMARTER DEATH RAY",
                        body: "The DEATH RAY only fires when the hit would really send you out. It looks at where you are, how close you are to the edge you're flying toward and whether the launch heads away from the attacker. A hit near the edge can set it off with less force, while a hit from the middle of the stage needs a lot more. It doesn't need 200% KB anymore, just a strong enough launch, and the closer you are to the edge of the blast zone the weaker that launch can be, and fixed launches, rebounds and pushes never set it off. Once it fires, they always fly all the way out instead of sometimes stopping short, and holding away during the freeze doesn't weaken any launch anymore."
                    },
                    {
                        title: "AIR GAME AND MORE",
                        body: "Aerials don't freeze the screen on hit anymore unless the target is at 100% KB or more. They also remember the direction you were holding for a short moment, so letting go of up right before you attack still gives you an up air. Holding up or down in the air keeps your weapon pointed that way while you drift, and up air reaches further below you and toward where you're moving.\n\n HOOKER is much slower while holding someone in a grab, and a missed grab pulls the hook back in instead of vanishing. MALLET's swing and light attacks are shorter. Holding attack as SLEDGEHAMMER no longer restarts his swing or flickers his hammer."
                    },
                    {
                        title: "REAL HITBOXES",
                        body: "Hits CHANGED FROM CONED, PURE DISTANCE BASED CHECKS TO STANDARD RECTANGULAR HITBOXES AND HURTBOXES. Every swing reaches out as a rectangle in the direction you aim, and it hits if it touches the other fighter's actual body. Press F9 in a match to see them, or double tap the new D button under restart in any offline match. Hits should line up much better with what you see, especially up close and against fighters above or below you.\n\n Up air also reaches further below you and toward the way you're moving. LANDSCAPER's UP REAP can't be interrupted or blocked anymore."
                    },
                    {
                        title: "ATTACK TRIGGERS",
                        body: "There's a new ATTACK TRIGGERS option in settings. BOTH works like always: tap a direction then attack for a light attack, or attack while moving fast to charge. CHARGE ATKS swaps light attacks out so the direction tap starts a charge, even standing still. LIGHT ATKS turns charging off so light attacks come out even at a full run.\n\n It only applies to local matches for now."
                    },
                    {
                        title: "BIGGER DEATH RAY",
                        body: "The DEATH RAY hangs on screen twice as long now, with a new critical hit sound when it fires. The purple trail waits until the freeze is over, so the moment of the hit is just you, them and the beam."
                    },
                    {
                        title: "HEAVIER CHARGES",
                        body: "Charged attacks take a bit longer to fill now, and any attack you start while running counts as a charge. A full charge from most fighters hits for 23%, launches further and freezes the screen a little longer on impact. To charge a spike, hold down and attack while you're falling. Aim up while rising from a jump to charge upward. While you charge, sparks get pulled into your weapon and it shakes harder the longer you hold. Let go and the weapon slams down from where you pulled it back, and the charged hit stuns longer than a 3rd hit.\n\n SLEDGEHAMMER can finally charge. He pulls his hammer back while you hold, and a full charge swings it 1.5x faster for 50%, breaking shields on the way. His normal swing can be blocked for half a shield, but blocking only slides him back a little instead of stunning him, and he takes longer to pull the hammer back after a swing.\n\n Combos stopped dropping into an aerial on the 2nd or 3rd hit, and running after someone mid-combo gives you your next hit instead of a charge. CHAINSAW can't reset his grind with his neutral special anymore, so he always explodes when he should. MALLET's triple dash whooshes higher with each strike."
                    },
                    {
                        title: "AERIALS",
                        body: "Most fighters have real air attacks now. In the air, attack with no direction to spin your weapon around you, forward to swing ahead, back to swing behind for the hardest hit, up to pop them upward, or down to spike. Your fighter keeps facing the same way in the air, so you can turn around and back air.\n\n Land while a swing is still out and you'll take a short landing lag, so time them. MALLET, SLEDGEHAMMER, CHAINSAW, LAWNMOWER, DEMOLITIONIST and CRAZER keep their own kits."
                    },
                    {
                        title: "COMBOS SHAKE UP",
                        body: "Not every fighter combos the same anymore. LUMBERER's combo is 2 hits now: his first chop shoves you forward and he dashes right after you, then the finisher.\n\n LANDSCAPER swings a bigger scythe with more reach, steps into every swing, slashes on every hit and gets a 4-hit combo. The trade-off is he swings slower and barely moves while swinging, so you can't just hold attack.\n\n Tilts also squash your fighter and slow you down until the swing is done."
                    },
                    {
                        title: "CHARGED ATTACKS",
                        body: "Every attack can be charged now. Hold attack while running at full speed and your fighter slows down and leans back to wind up. Tilts still work whenever you're not running full speed. Hold it long enough and most fighters throw a CHARGED ATTACK that hits like a finisher and launches harder the longer you held it. Standing still, attack works like before. Spikes don't wind up anymore either.\n\n TRAPPER dashes far with a charged harpoon stab, DEMOLITIONIST's tape reaches further, and CRAZER fires a burst of up to 5 shots. LONGSWORD's LUNGE is quicker and passes through people.\n\n Tournament rooms also fit 6 spectators instead of 4.\n\n Fighters also turn to face the way they're going now, tilt away from hits, and tumble when they get launched hard."
                    }
                ]
            },
            {
                name: "UP & DOWN SPECIALS 1ST PATCH",
                date: "11/28/26",
                entries: [
                    {
                        title: "TOURNAMENT ON HOLD",
                        body: "The tournament is on hold and will NOT start Monday 11/30, since not enough players signed up. If you want in, please email zamanarvin@sewanhakaschools.org as soon as you can. The two players who make it to the finals each get a digital Steam gift card."
                    },
                    {
                        title: "ACCOUNTS",
                        body: "You can make an account now. Open settings, hit SIGN IN next to ACCOUNT, and pick a name and password. Your progress still saves on your device like before, but it also gets copied to the server after every match, so if one BLOCK BATTLE site is down you can sign in on another and pick up where you left off.\n\n Signing in on a new device combines what's there with what's on your account, so you never lose anything, and nobody can wipe your progress even if they get into your account. You stay signed in until you log out. If you're on a shared computer, log out when you're done. There's no password reset yet, so don't forget it. Transfer codes still work too.\n\n Online, signed in players show up by their account name instead of a #number, like NAME (USERNAME), or just the username if it matches. Your online name starts as your username, and you can still change it. Hover over a signed in player's row in a lobby or the player list and click VIEW ACHIEVEMENTS to see their achievements."
                    },
                    {
                        title: "CHAINSAW BUILDING",
                        body: "CHAINSAW builds a lot cleaner now. In build mode, walls go right beside you and the ceiling and floor line up with them, so you can box yourself in without moving, with no gaps in the corners.\n\n Standing on a floor plank or a ramp you built, attack keeps building from its end, whichever way you're walking, so you can lay out a bridge or a long ramp as you go. You have to walk out to the last plank to keep going. Press special while moving to place the normal aimed way instead.\n\n Hold up or down with left or right to place a plank diagonally. It goes right under your feet as a ramp heading up or down the way you hold, and anyone can walk up and down it smoothly or land on it from above. From underneath it's solid, so you can't jump or walk through it. Flat planks, walls and the map's platforms still win, so a ramp can't pull you through them. And his air plank drops right under your feet, so you land on it instantly instead of falling onto it. In build mode you need to double-tap jump to jump off the ground, so tapping up to aim doesn't send you flying. Jumping again in the air works like normal."
                    },
                    {
                        title: "FOREVER PLANKS",
                        body: "New orange modifier. With FOREVER PLANKS on, every plank and wall stays up until somebody breaks it, CHAINSAW's planks and MALLET's and SLEDGEHAMMER's steel walls alike. Build a fortress and keep it."
                    },
                    {
                        title: "LETHAL HITS",
                        body: "Once you're at 200% KB, you're in real danger. On every map except INFINITE BRIDGE, any hit whose launch grows with your KB sends you flying three times as hard. Hits with a fixed or capped launch stay the same, so tilts and the like still won't finish you."
                    },
                    {
                        title: "MASTERY PROGRESS",
                        body: "You can finally see how close you are to a mastery. Character select shows how many of the 14 variants you've beaten with the fighter you're on, the tiles you've already beaten get an orange check, and the CPU preview tells you when a win would count.\n\n Every mastery and BOT MASTER card in the achievements menu has a row of all 14 variants too, with the ones you haven't beaten dimmed. Hover one to see who it is."
                    },
                    {
                        title: "ACHIEVEMENT TABS",
                        body: "The achievements menu is split into tabs now: ALL, UNLOCKS, BOT MASTER, MASTERY, EXTRA and SECRETS. Click one, or use Q and E (or the shoulder buttons on a controller) to flip through them. There's already something waiting in SECRETS."
                    },
                    {
                        title: "GOLD SKINS ONLINE",
                        body: "Gold skins work online now. Pick your fighter in the online menu and use the GOLD button under it, and everyone in the match sees you in gold."
                    },
                    {
                        title: "NEW BUTTON LOOK",
                        body: "Buttons all over the game match the main menu now, with dark bodies and dark outlines. That covers the online menus, map and modifier select, character select and the achievements menu."
                    },
                    {
                        title: "BLOCKABLE NETS",
                        body: "TRAPPER's net can be blocked now, by anyone. It pops up off your shield and keeps flying the way it was thrown, landing past you instead of wrapping you up. That net won't catch you, but it can still catch anyone else who walks into it."
                    },
                    {
                        title: "TRAPPER'S NEW FINISHER",
                        body: "TRAPPER's third harpoon stab doesn't pin anymore. It knocks you away like a normal finisher, just softer, and it doesn't get stronger the more damage you have. The catch is you can't do anything for a moment after, unless you land first.\n\n His empty-handed third punch knocks people away normally now instead of popping them straight up."
                    },
                    {
                        title: "MALLET TRIPLE DASH",
                        body: "MALLET's up and down special has its own swing animation now: a quick three-strike flurry, one per dash. The first swing that lands drags them along in front of the mallet through the whole thing, and the last one launches them along the dash. He goes right through people while dashing, so carrying someone doesn't knock him off course."
                    },
                    {
                        title: "MORE CHANGES",
                        body: "Your KB% number shakes whenever it goes up, harder for bigger hits. MALLET's swing shakes whoever it hits a lot harder too. Up tilts leave you stuck for a bit less time after the hit.\n\n CRAZER's 5th shot explosion can't launch you up or down as far anymore, and its sideways push grows slower with KB. HARD and VERY HARD CPUs block TRAPPER's nets, and VERY HARD ones block ANGLER's hook.\n\n LAWNMOWER's up special goes the way he last faced instead of always going right. CHAINSAW can grind people above him again. His explosion launches 1.3x harder, and anyone still stunned from a hit bounces off planks and walls even harder than they hit them. The name filter catches a few more bad names, and tournament room player slots are spaced out more."
                    }
                ]
            },
            {
                name: "UP & DOWN SPECIALS",
                date: "11/27/26",
                entries: [
                    {
                        title: "UP & DOWN SPECIALS",
                        body: "Every fighter's special got split three ways. Double-tap left or right for the side special like always, or hold up or down and press special for two brand new ones.\n\n LONGSWORD lunges twice, DAGGER darts diagonally, LUMBERER power swings up or down, and CHAINSAW grinds people above or below him. ANGLER casts his hook up to pull himself onto platforms or down to reel people in, and TRAPPER rises on a harpoon with SPEARFISH or dives diagonally into a stab flurry with HARPOON DIVE.\n\n LANDSCAPER reaps over his head or whirls down onto people, and LAWNMOWER rockets himself into a headbutt or crash rides his mower onto your head. MALLET does a three-swing dash, SLEDGEHAMMER slams down or spins up in a WHIRLWIND, SLATE dashes with his dagger out, HOOKER grabs above and below, and DEMOLITIONIST pogos off his tape measure or drops into a slam."
                    },
                    {
                        title: "SPIKES",
                        body: "Attacking downward and down tilts are spikes now. Your fighter winds back and leans forward for a split second, then swings wide in front of them and sends whoever it catches flying down at an angle. Great for knocking people back down when they're trying to get back to the stage.\n\n If they're standing on the ground, it sends them up at that angle instead, so nobody gets stuck. SLEDGEHAMMER leans way back first and brings the hammer smashing down, slow but brutal. GUNMAN, DEMOLITIONIST, CHAINSAW and LAWNMOWER keep their own down attacks."
                    },
                    {
                        title: "HARPOON DIVE FLURRY",
                        body: "TRAPPER's HARPOON DIVE comes in at a steep angle now. Catch someone with it, or land close enough to them, and he unloads 8 quick harpoon stabs before launching them down the same angle. SPEARFISH does the same flurry on whoever he skewers before flinging them. If they're stuck on the ground, they go up instead, so no getting stunlocked into the floor."
                    },
                    {
                        title: "SLEDGEHAMMER'S FINAL STAND",
                        body: "SLEDGEHAMMER's wall doesn't go down without taking the hit with it. If an attack breaks the wall, that attack still gets stopped, so you're covered even when it shatters."
                    },
                    {
                        title: "FIGHTER MASTERIES",
                        body: "Every fighter has a mastery achievement now. As that fighter, beat all 14 fighter variants on HARD or VERY HARD with at least 2 lives left. Flawless wins you already had still count toward it. You need the fighter's other variant unlocked before it starts counting.\n\n Master a fighter and you unlock its gold skin for every variant. Gold bodies, gold weapons, gold everything they throw. You can turn it on or off with the GOLD button in character select."
                    },
                    {
                        title: "FIGHTER INFO HIGHLIGHTS",
                        body: "Every fighter's info is caught up with the new moves. Anything new this update shows up green and anything that changed shows up yellow, so you can spot what's different at a glance. DIR SPECIAL is called SIDE SPECIAL in there now too.\n\n Press I anywhere in the game to open it, menus included."
                    },
                    {
                        title: "SLEDGEHAMMER WHIRLWIND",
                        body: "SLEDGEHAMMER finally has his up special. He spins the sledgehammer around himself and shoots straight up, hitting three times on the way.\n\n Anyone who touches the spin before the last hit gets dragged up with him, and the third hit sends them flying the way he's facing."
                    },
                    {
                        title: "RECOIL BLAST",
                        body: "CRAZER's side special is RECOIL BLAST now. He holds his pistol steady while a ring closes in, then fires one huge beam behind him and the kick sends him flying the other way. Up shoots down to send him up, down shoots up to send him down.\n\n The beam goes right through walls and fighters, losing some punch with each one, so you can hit a whole line of people. The one thing it can't get through is a SLEDGEHAMMER wall.\n\n The gun only has 10 blasts in it. Push it past that and it blows up in his hands, he says what we're all thinking, and pulls out the minigun. MINI is back for the rest of the match, firing whichever way you press and pinning down whoever's in front of it."
                    },
                    {
                        title: "SIDE SPECIALS TONED DOWN",
                        body: "With up and down specials in, side specials were doing too much. They hit 75% as hard now, except CRAZER's. MALLET's heal and SLEDGEHAMMER's QUICKSLAM got the same cut.\n\n LANDSCAPER's GRUELING SLAM gives him a little hop at the end of the swing, so it works like an extra jump."
                    },
                    {
                        title: "LAWNMOWER CHANGES",
                        body: "Getting hit while riding blows LAWNMOWER's mower up under him instead of letting it roll away. It hurts him a bit, but he gets it back a second later. The triple jump that ditched the mower is gone.\n\n EJECT speeds up when it drives through grass, the PULL CORD wait is a little shorter, and PLOW hits softer. Holding up or down while spraying clippings fires the up or down special instead."
                    },
                    {
                        title: "MORE BALANCE CHANGES",
                        body: "CHAINSAW's saw hits softer, but its cooldown is shorter, and blocking a RAMPAGE bounces him back. Combo finishers send you further sideways and a little less high. LONGSWORD's QUICK DRAW hits harder and reaches further. SLEDGEHAMMER's QUICKSLAM follow-up happens on its own now, and TRAPPER's harpoon jabs drag him in after the target so the pin always lines up.\n\n CPUs got shuffled around: EASY and NORMAL stop grabbing ledges and edgeguarding, HARD does both, and VERY HARD blocks a lot more."
                    },
                    {
                        title: "INVITE LINKS",
                        body: "Online lobbies have an invite link now. Hit COPY LINK, send it to a friend, and opening it drops them right into your lobby, even a private one."
                    },
                    {
                        title: "BOT MASTER IV",
                        body: "BOT MASTER IV doesn't have a reward for now, so it shows NONE instead of ???."
                    },
                    {
                        title: "GAME STAMP",
                        body: "The GAME screen at the end of a match slams in like a stamp, shakes the screen and has its own sound. GUNMAN's SHOTGUN got its own sound too."
                    },
                    {
                        title: "NO MERCY BLIZZARD",
                        body: "With NO MERCY on, SNOWY's blizzard kept freezing everyone back to back and could lock you in ice the whole match. The freeze is half as long with NO MERCY now, so you get a chance to move between blizzards."
                    },
                    {
                        title: "ONLINE MATCH RESULTS",
                        body: "Online matches end with a full results screen instead of just VICTORY or DEFEAT. It shows the winner's player name, plus everyone's KOs, max KB and damage dealt, the same stats as an offline match. In tournament matches it also shows how many games each player has won in the current set, and the room keeps that count between games."
                    },
                    {
                        title: "TOURNAMENT MATCHES",
                        body: "Tournament matches are a new kind of online room. They're always 1v1 and modifier free, and playing in one takes an invite, and both players can pick any fighter and variant, unlocked or not. Before the match, each player bans one fighter variant in secret, and once both bans are in, they're off the table for both players.\n\n The host doesn't play. They run the room: kicking people, starting each match, choosing which player picks the stage and starting a NEW SET, which clears the bans and the win count. Anyone online can watch: tournament matches show up gold in BROWSE LOBBIES with a WATCH button, and you can hop in any time, even mid-match. Up to 4 viewers, and SEE VIEWERS shows who's watching. Tournament matches don't count toward achievements, and only hosts have the code for the HOST TOURNAMENT MATCH button."
                    }
                ]
            },
            {
                name: "ACHIEVEMENTS 1ST PATCH",
                date: "11/23/26",
                entries: [
                    {
                        title: "ONLINE MENU REWORK",
                        body: "Picking your fighter online isn't squeezed into a tiny side panel anymore. The panel just shows your name, your fighter and a big SELECT CHARACTER button, which opens a full character picker with every fighter, a live preview swinging their weapon, variants and their info. You can also open it with C.\n\n Press I in the online menu to pull up ADVANCED INFO for your fighter, and ADVANCED INFO now shows each fighter's little one-liner too."
                    },
                    {
                        title: "CHARACTER SELECT TWEAKS",
                        body: "The READY TO FIGHT bar has more room so it doesn't crowd the fighters and cards, and it reacts when you hover or click it. In VS CPU, the BOT MASTER progress sits above the CPU's fighter name so it stays clear of the READY button."
                    },
                    {
                        title: "AIR DODGE BUFF",
                        body: "Air dodge keeps you invincible a little longer, 0.45 seconds instead of 0.35. While you're invincible you also pass right through other players, so you can dodge through someone instead of bumping into them."
                    },
                    {
                        title: "LOWER SIDE LAUNCHES",
                        body: "Getting hit from the side can't pop you up very high anymore, no matter how much KB you have. You still fly sideways just as far, so side hits go for the edge instead of the top. This goes for GUNMAN's shotgun too."
                    },
                    {
                        title: "MODIFIER WARNING",
                        body: "The modifiers page now says right under the title that matches with modifiers don't count toward achievements, and the first time you turn one on you get a heads up about it. Online, hosts see it on the modifiers page and everyone sees it in the lobby's modifier list."
                    },
                    {
                        title: "TOUCH CONTROLS FIX ATTEMPT",
                        body: "On phones and iPads, the buttons and thumbstick could suddenly stop working mid-match until you switched tabs and came back. This is an attempt to fix that: lifting your finger should always let go of the button now, even when your device swallows the touch. Let us know if it still happens."
                    },
                    {
                        title: "EASIER CHAINSAW",
                        body: "CHAINSAW only takes one win as LUMBERER without getting KO'd now. If you were already halfway there, it unlocks the next time you open the game and you get the notification for it."
                    },
                    {
                        title: "ONLINE ACHIEVEMENTS",
                        body: "You only need to deal 30% damage in an online match for it to count, no matter how many players are in the lobby. Going idle for 10 seconds doesn't cost you your progress anymore, but 20 seconds still gets you kicked, and if anyone is AFK or gone for half the match it still doesn't count for anybody."
                    },
                    {
                        title: "HOOKER CHANGES",
                        body: "HOOKER's GRAB fling grows with damage again, just a lot slower than a normal hit: it goes 1.5x as far on someone at 100% KB. His air crowbar throw only pushes him half as hard when there's nothing under him, so you can't keep flying with it anymore."
                    },
                    {
                        title: "CHILLER NORMAL BOTS",
                        body: "NORMAL bots react slower, wait longer between swings and pass on more openings. They don't grab ledges or use SMACKDOWN anymore either."
                    }
                ]
            },
            {
                name: "ACHIEVEMENTS UPDATE",
                date: "11/22/26",
                entries: [
                    {
                        title: "ACHIEVEMENTS",
                        body: "There's a new ribbon button under settings on every menu, and in the settings while you're in a match. It opens your ACHIEVEMENTS: what each one asks for, how close you are, and what you get for it. After a match, notifications pop in from the bottom right to show what you made progress on, with a big yellow flash when you finish one.\n\n They only count with no modifiers, either online or against a NORMAL CPU or harder. BOT MASTER I to IV are the exception: beat every fighter and every variant as a CPU on each difficulty, EASY included. WHAT A DAMN BLOCKHEAD! wants 500 blocked hits. Online, you also have to deal at least 100% damage in the match for it to count, or 75% with 3 players and 50% with 4. If anyone sits AFK or leaves for half the match, nobody gets progress from it, so no farming off a second account. Your progress saves in your browser. To move it somewhere else, get a transfer code: it works once and only for 10 minutes."
                    },
                    {
                        title: "VARIANT UNLOCKS",
                        body: "Every fighter's second variant is locked now. You unlock it by doing an achievement with their first one, like winning twice as LUMBERER without getting KO'd once for CHAINSAW, or KOing someone with a GRAB fling as HOOKER for DEMOLITIONIST. They're meant to be quick, one or two matches each. Until you unlock one, you can't pick it for a CPU either."
                    },
                    {
                        title: "HOOKER CHANGES",
                        body: "HOOKER's GRAB fling launches the same distance no matter how much damage they have, so it sets up KOs instead of being one. His CROWBAR VAULT tips over 1.7x faster, so you get in the air sooner."
                    },
                    {
                        title: "NO AFK ONLINE",
                        body: "Stop pressing buttons online for 10 seconds in total (not counting time you're stunned) and you won't get achievement progress that match. Hit 20 seconds and you get kicked."
                    },
                    {
                        title: "QUICK RESTART",
                        body: "There's a restart button right under the settings button during a match now. It asks if you're sure first, so you won't restart by accident."
                    },
                    {
                        title: "CHAINSAW RAMPAGE",
                        body: "CHAINSAW's RAMPAGE fires his chainsaw out on a cord now, then reels it back in. It still cuts twice as fast, but now it can catch people way outside his normal reach."
                    },
                    {
                        title: "LAWNMOWER CHANGES",
                        body: "Lose your mower as LAWNMOWER and the PULL CORD takes 13 seconds now instead of 8. Every grass you cut in the match shaves a bit off, down to half at 100 cuts. A clock flashes over him every time he cuts grass, getting bluer the closer he gets to 100.\n\n His CLIPPINGS don't chip your shield anymore when you block them, and his PULL CORD swing reaches a bit further."
                    },
                    {
                        title: "AIR DODGE FIX",
                        body: "AIR DODGE can't rocket you way up anymore when you use it at the top of a jump. It gives you about one jump's worth of height now, and still pushes you sideways just as far."
                    },
                    {
                        title: "SMARTER BOTS",
                        body: "HOOKER bots on HARD and up carry you toward the edge before flinging you. HOOKER bots also VAULT up to you when you're high above them, TRAPPER bots throw harpoons from a distance, and every bot uses its AIR DODGE to get back to the stage."
                    }
                ]
            },
            {
                name: "MAPS & MORE 4TH PATCH",
                date: "11/21/26",
                entries: [
                    {
                        title: "OFF-SCREEN ARROWS",
                        body: "Get knocked off the screen and you won't lose track of yourself anymore. An arrow in your color sits on the edge of the screen pointing right at you, and it gets smaller the farther out you are."
                    },
                    {
                        title: "WALL CHANGES",
                        body: "MALLET's heavy swing doesn't one-shot SLEDGEHAMMER's THICK STEEL PLANK anymore. It takes a bunch of swings to break it now.\n\n SNOWY cannonballs that hit SLEDGEHAMMER's wall just bounce back off it and fall instead of homing in on someone. They can still smack anyone who's in the way on the way down."
                    },
                    {
                        title: "CROWBARMAN GRAB",
                        body: "CROWBARMAN's GRAB takes a little longer to come out and he almost stops moving while he winds it up, so you can see it coming. If it misses, the crowbar snaps back quickly."
                    },
                    {
                        title: "SMARTER BOTS",
                        body: "NORMAL and HARD bots don't block instantly anymore, so you can actually get hits in, and HARD bots don't run from LONGSWORD's counter the moment it's up. Bots back off from a CROWBARMAN GRAB they see coming, and SLATEMAN bots actually use their slide and steer it without flying off the stage."
                    },
                    {
                        title: "SOUNDS + FIXES",
                        body: "The SNOWY cannon has new firing and impact sounds, the character and map select hover sound got reworked, and the match countdown is a bit faster. SNOWY's ground is narrower and got a touch-up.\n\n Fixed SCYTHEMAN's GRUELING SLAM missing if he got hit right as it landed."
                    }
                ]
            },
            {
                name: "MAPS & MORE 3RD PATCH",
                date: "11/20/26",
                entries: [
                    {
                        title: "AIR DODGE",
                        body: "You can't block in the air anymore. Pressing block in the air does an AIR DODGE instead: a quick hop upward, angled whichever way you're moving, and you can't be hit for a split second. You get one per trip through the air, and it comes back when you land or grab a ledge. It doesn't use your shield, but you can't dodge while you're getting comboed.\n\n Walking or getting knocked off a ledge while you're blocking drops your shield too."
                    },
                    {
                        title: "SLEDGEHAMMER SHATTERS SHIELDS",
                        body: "SLEDGEHAMMER's big swing and the second hit of QUICKSLAM break any shield in one hit, LONGSWORD's included, so blocking him is a bad idea. He can swing straight through his own THICK STEEL PLANK again too, so he can hide behind it and hit you through it."
                    },
                    {
                        title: "CROWBARMAN GRAB",
                        body: "CROWBARMAN's GRAB can't be blocked anymore, but he moves half as fast while he's holding someone.\n\n Fixed CROWBARMAN being able to spam his neutral special and fly while falling back in after getting KO'd."
                    },
                    {
                        title: "FIXES",
                        body: "The name filter catches more bad names. Players whose connection silently died get dropped from the server, so they stop showing up in the online count."
                    }
                ]
            },
            {
                name: "MAPS & MORE 2ND PATCH",
                date: "11/18/26",
                entries: [
                    {
                        title: "HOOKER REWORK + NEUTRAL SPECIAL",
                        body: "HOOKER finally has a neutral special! On the ground he plants a little crowbar, tips it over and vaults WAY up into the air, about twice as high as a normal jump, and he still has his double jump after. The crowbar spins out ahead of him and curves back into his hand, and he can vault again as soon as he catches it. Get hit while it's planted and the vault's cancelled.\n\n His GRAB finally throws people properly too. Press attack while you're holding someone and you'll swing them all the way around you on your crowbar before flinging them. The throw gets stronger the more damage they have, but you can't attack for 2 seconds after."
                    },
                    {
                        title: "BLIZZARD ICE",
                        body: "SNOWY's blizzard freezes everyone in a block of ice for a moment when it hits, so you can actually tell it got you, and it doesn't slow you down as much anymore."
                    },
                    {
                        title: "NO MORE FLOOR PINS",
                        body: "Hitting someone downward while they're standing on something always pops them out the same way now, a little up and away from you, no matter who's attacking or how much damage they have. That means no more getting stuck in the floor by weak hits like LAWNMOWER's PULLCORD while your damage climbs. Hit them from the air and you can bring them right back up into a combo. Real pins like FISHERMAN's harpoon and GRUELING SLAM still pin.\n\n SNOWY's cannonballs are a lot less brutal too: blocking one only takes a chunk of your shield instead of breaking it, and they launch a bit less."
                    },
                    {
                        title: "SLEDGEHAMMER DASH",
                        body: "SLEDGEHAMMER's QUICKSLAM starts with a quick dash now, so it actually reaches people. The follow-up has its own swing and stays facing the right way when you jump up into it.\n\n His THICK STEEL PLANK bats SNOWY cannonballs right back at your opponent, just like LONGSWORD."
                    },
                    {
                        title: "HITS FEEL HEAVIER",
                        body: "There's a new STRONG knockback level at 60%, and launches at STRONG, HEAVY and VIOLENT freeze the screen longer. Hit particles got a makeover too: fewer of them, a bit choppy, flying out in an arc, and they skip the really heavy hits. Don't like them? Turn them off with the new HIT PARTICLES setting.\n\n SUPER PRY's falling platform launches a lot higher now, DEMOLITIONIST's TAPE PUNCH can break walls, and the main menu keeps the online count up to date."
                    },
                    {
                        title: "DOUBLE-TAP DOWNSLAM",
                        body: "Downslams are a double-tap of down in the air now instead of holding it, so no more slamming by accident. Tap it early and the slam goes off as soon as you're allowed to.\n\n DEMOLITIONIST's TAPE PUNCH sends people further sideways, and his tape points up or down when he's facing that way, so a punch goes where it's aimed. You can jump up through his SUPER PRY crowbar from underneath now, and the falling platform launches tanky fighters just as far as everyone else."
                    }
                ]
            },
            {
                name: "MAPS & MORE 1ST PATCH",
                date: "11/17/26",
                entries: [
                    {
                        title: "JUNGLE RAINSTORM",
                        body: "JUNGLE ARENA finally has its own weather: a RAINSTORM. No more borrowing DESERT's sandstorm.\n\n It doesn't hurt, but everyone gets soaked and turns a little blue. While it's pouring you move slower, your hits only deal half damage, and the ground gets slippery, so you take a moment to get going and slide before you stop. The sunlight and shadows fade away while it rains and come back once it clears up.\n\n The flytraps love the rain. Get caught by one during a storm and it holds on twice as long and gulps you down twice as many times, so stay away from those mud pillars when the clouds open up."
                    },
                    {
                        title: "DESKTOP AUTO UPDATES",
                        body: "The desktop app updates itself now! Every time you open it, it grabs the newest version of the game, and only the parts that changed, so most updates take seconds instead of a whole new download.\n\n If you're offline it just starts the version you already have. Once in a while an update will need a brand new app, and it'll tell you when that happens. If online play ever says you're out of date, just restart the app."
                    },
                    {
                        title: "DEMOLITIONIST TUNE-UP",
                        body: "DEMOLITIONIST was a bit much, so he got a big round of changes.\n\n TAPE PUNCH reaches 250px instead of 350px and doesn't launch nearly as far, but it's quicker to use again: each punch takes exactly one second from start to finish instead of a second and a half. The fist flies out a little slower so you can see it coming, and you can hold up or down to punch straight up or straight down. Block a punch with a well-timed block and the tape snaps right back, then he gets countered as soon as it's in.\n\n CROWBAR SLAM is a totally different move now. Instead of a REALLY slow 20% slam that buried you in the ground, it's a quick overhead swing that SMACKS DOWN whoever it hits, dealing 25% damage. While it winds up he charges forward fast and can't turn around, and he's slowed down until the crowbar is back on.\n\n SUPER PRY changed too. The wedged crowbar is solid now, so you can stand on it or bump into it. Land your downslams on top of it and it leans further out with every notch, and leans back if you wait too long. When the platform rips out, the crowbar goes flying and a new one shows up 2 seconds later.\n\n The falling platform still hits for 85%, but the launch is half as strong, so it's not a guaranteed KO anymore. You can block it too, though it'll shatter your shield, and LONGSWORD can bat it away sideways into anyone in its path. Its warning is easier to spot: a wider, brighter red column, a white !, and a new alarm sound."
                    },
                    {
                        title: "BALANCE",
                        body: " -- JUNGLE's flytraps reach 100px further.\n\n -- A hit that costs more than your whole shield to block now leaves you stunned longer after it breaks, the more it overshot."
                    },
                    {
                        title: "FIXES",
                        body: " -- Changed or replaced pictures and sounds show up right after an update on every site now, instead of sometimes staying old no matter how many times you refresh."
                    }
                ]
            },
            {
                name: "MAPS & MORE",
                date: "11/17/26",
                entries: [
                    {
                        title: "DEMOLITIONIST",
                        body: "CROWBARMAN has a brand new variant: DEMOLITIONIST, a demolition worker with a tape measure that punches and a HUGE crowbar strapped to his back.\n\n He has no combo, just one big punch: the fist on the end of the tape shoots out up to 350px and sends the first person in its way flying. The catch is a second and a half between punches. His tilts are quick short pokes with no wind back at all.\n\n With the crowbar on his back he's slow and jumps low, but his punches don't push him around. Plant it in the ground with neutral special and he's quick again, but every punch shoves him backwards. Punch the planted crowbar to ZIP straight to it.\n\n His double-tap is CROWBAR SLAM, one REALLY slow swing that flattens whoever it hits into the ground for 20%. You can keep punching while it winds up, so herd them into it.\n\n And the big one: plant the crowbar right at a bottom corner of a platform and it wedges in. Downslam onto it three times (he can downslam way sooner after jumping than anyone else) and you'll hear it rip a little more each time, then the whole platform explodes out, spins up into the sky and comes crashing down on your opponent for a massive 85% and a launch that'll probably end their stock. A red column shows where it's coming. It stays where it crashes for the rest of the match, tilted, and anyone can stand on it.\n\n CPUs know how to pull it off too, so don't wander too far from a DEMOLITIONIST.\n\n And don't worry, HOOKER isn't forgotten. His rework and redesign are coming tomorrow!"
                    },
                    {
                        title: "MAP DANGERS",
                        body: "Every arena fights back now. We call these map dangers.\n\n SNOWY ARENA has a cannon up on the cliff. Every 15 seconds it picks someone and a red mark follows them for 3 seconds. When the mark spins fast it's locked on: one cannonball goes where it thinks you're headed and a second lands where you were standing. They launch anything in their path, stay dangerous on the way down, and stick in the bridge as solid lumps for 5 seconds. Blocking one saves you from the launch but always shatters your shield.\n\n DESERT ARENA has a heat ray. Every so often a huge beam slams down at an angle on a random player and sways for 3 seconds. Stand in it and you burn, and you keep burning for a bit after you get out. SLATEMAN loves it: burning makes him glow red, hit harder, reach further, slide faster and run way faster, but he goes flying a bit easier too.\n\n JUNGLE ARENA has mud pillars. Every so often one or two burst up out of the ground, shaking as they rise, and you can stand on them or get blocked by them. Each one has a flytrap on top that turns to follow the closest player for 5 seconds, then snaps out on a vine at anyone within reach. If it gets you, you're stuck in its mouth for 3 seconds taking 3% every half second, but nothing else can hit you in there. Then it spits you out toward the middle of the stage and the pillar sinks back down.\n\n Map dangers are always on unless you pick the new yellow NO DANGERS modifier. The new red NO MERCY modifier is the opposite: the weather never stops and the dangers get a lot nastier."
                    },
                    {
                        title: "NEUTRAL SPECIALS",
                        body: "Some fighters never had a neutral special. They're getting them now.\n\n SLATEMAN can BRACE: on the ground he turns to stone, locks in place and heals 10% every second until you move again or get hit. In the air it's ROCKFALL, an untouchable drop straight down that smacks anyone below.\n\n LONGSWORD can SHEATHE his sword with a little shove. Sheathed he runs faster, and his next attack is a QUICK DRAW: a quick windup into a slash that hits way harder than anything else he has. Pressing it again while sheathed goes straight into a QUICK DRAW. He can still block while sheathed, but his shield drains twice as fast, and catching a hit that way pulls off a QUICK DRAW straight into whoever swung. Projectiles he bats back while sheathed hit 1.2x harder, and a thrown axe or fish he bats back flies straight at whoever threw it, even faster.\n\n GUNMAN traded his grenade for a SHOTGUN: a close-range blast that hits everyone in front of him as hard as the grenade did, with a little kick back. Two shells, then a quick reload. He also keeps his last-used gun out now, so you can always see what he's holding.\n\n LUMBERER can THROW his axe now. It spins out in an arc, leaves anyone it hits CHOPPED for a moment and sticks into whatever it lands on. A moment later it RECALLs itself, flying back to you and hitting everyone in its way. Just remember you can't swing until it's back in your hands.\n\n DAGGER's QUICKSTEP is his neutral special now: he vanishes in a puff of smoke, pops back up a short way off in any direction, and if he slipped past you on the way, darts right back at you. His double-tap is a brand new move, PLUNGE: five quick stabbing dashes in a row, ending with a 10% finisher that sends them flying, 30% in total.\n\n ANGLER can FISH THROW: he winds up and flings a fish a short way in front of him. It smacks whoever it hits and goes flying off spinning. The windup is the only limit, he never runs out of fish."
                    },
                    {
                        title: "JUNGLE MAKEOVER",
                        body: "JUNGLE ARENA's scaffolds don't pile on top of each other anymore. Every tower has its own spot now: a tall tower on each side with a smaller one stacked on top, and a little tower standing on the middle of the main stage.\n\n Sunlight pours in through the gap in the canopy now, with shafts of light and sharp shadows falling across the stage. The scaffolds cast shadows under their top bars, fighters cast shadows like they do on SNOWY, and the map select preview shows the new look."
                    },
                    {
                        title: "DESKTOP APP (ALPHA)",
                        body: "BLOCK BATTLE!! has a desktop app now, for Windows, macOS and Linux. Grab it from the Releases page on GitHub.\n\n It's an early alpha, so the website is still the best way to play: it always has the newest version, and the app doesn't update itself yet."
                    },
                    {
                        title: "SCREEN SHAKE",
                        body: "There's a new SCREEN SHAKE setting: DEFAULT, REDUCED or NONE. It works in online matches too.\n\n Big launches don't shake the whole screen anymore. Instead, whoever got launched shakes in place while the hit freezes, so you can see exactly who just got sent flying."
                    },
                    {
                        title: "NEW CHARACTER SELECT",
                        body: "Character select got a full makeover. Every fighter sits in one big grid up top, and below it each side gets its own card with a live look at the fighter, weapon out, cycling through their attacks.\n\n Move around with WASD or the arrows, switch variants with Q or /, and lock in with E, SHIFT or the big READY button on your card. Once both sides are locked, a READY TO FIGHT bar slides in, so hit it to start. On phones, each card has its own little DPAD with an OK button.\n\n Picking a CPU? Its difficulty is right on its card."
                    },
                    {
                        title: "INFO IN MATCHES",
                        body: "Forgot what your fighter does? Press I in the middle of a match to pause and pull up their ADVANCED INFO. There's also a new info button in the pause menu, so phones can get to it too, and a FIGHTER INFO button in the settings menu on every screen. On character select, I opens it on whoever P1 has picked.\n\n The pause menu buttons now match the arena you're on instead of always being sandy, and the settings gear switches colors the moment you pick a map."
                    },
                    {
                        title: "ADVANCED INFO",
                        body: "Fighter details have their own panel now. Press I in a match, hit the info button in the pause menu, or open it from the online menu to see everything a fighter can do, with a big look at their icon. Use the arrows to flip through every fighter, scroll if there's a lot to read, and hit X to close it.\n\n Moves that were never written down are in there now too, like TRAPPER's harpoons, CHAINSAW's digging and building and LONGSWORD's block.\n\n The online fighter box got slimmer, so the lobby side has a lot more room."
                    },
                    {
                        title: "LONGSWORD BLOCK",
                        body: "LONGSWORD was falling behind, so his block does a lot more now. Block a melee hit and the attacker gets knocked back in a little hop and stunned instead of just frozen, for up to 1.1 seconds if your timing is good. That's a free combo starter.\n\n He also sends projectiles back where they came from: harpoons, LAWNMOWER's eject, even GUNMAN's bullets. Just not TRAPPER's net. He can even smack a SNOWY cannonball at whoever's closest, painted their color, three times as fast, but it shatters his shield.\n\n The catch is his shield breaks faster than everyone else's, though it refills quicker too.\n\n CPUs know all of this too. A LONGSWORD CPU will happily send your stuff back, and the harder CPUs won't swing into his block."
                    },
                    {
                        title: "NEW BLOCK LOOKS",
                        body: "LONGSWORD actually raises his sword when he blocks now, swinging it up into his big third-hit pose and holding it there. When he catches a hit, a sword-shaped flash in your color pops out instead of the usual shield.\n\n Broken shields got a touch-up too. The crack mark that shows up when anyone's shield shatters is now your player color, whatever color you are."
                    },
                    {
                        title: "TRAPPER NETS",
                        body: "TRAPPER's net stops at walls now. Fly it into the side of a platform or a steel wall and it crashes straight down. Land it on top of one and it lays there, and it falls again if the wall goes away."
                    },
                    {
                        title: "ONLINE CPUS",
                        body: "Short a player online? The host can now fill an open slot with a CPU. It picks a random fighter and plays on HARD.\n\n You get one CPU per lobby, and it only works in 3 and 4 player lobbies. 1V1s are still people only."
                    },
                    {
                        title: "VIEW MODIFIERS",
                        body: "Lobbies used to just tell you how many modifiers were on. Now there's a VIEW MODIFIERS button right next to that count that opens a list of every modifier the host picked, with their settings and what they do. Scroll through it and hit X when you're done."
                    },
                    {
                        title: "QUICK 1V1 COUNT",
                        body: "You can see how many people are waiting in QUICK 1V1 now, right on the button and while you're searching. It's counted separately from open lobbies.\n\n Players who tabbed away still show up in the invite list, marked AWAY, so you can invite them."
                    },
                    {
                        title: "BALANCE",
                        body: " -- MALLET's SIPHONING REPAIR heals 5% per missed strike instead of 7.5%. Landed strikes still heal 25%.\n\n -- CHOPPED slows you to 35% speed on the ground and 75% in the air instead of a flat 50%.\n\n -- GUNMAN's shots, MINI included, hit whoever is first in the line of fire, and chip blocks less.\n\n -- LAWNMOWER's PLOW reaches further and its explosion hits way harder, but it only hits people right in front of the mower at about mower height, and blocking it blows the mower up right away for a small push.\n\n -- LAWNMOWER's EJECT hits for 40% instead of 25%. Blocking or batting it back costs 45% of a shield.\n\n -- TRAPPER's net can't be blocked or parried, and traps you for 2 seconds instead of 3.\n\n -- DESERT's heat ray comes back 7 seconds after it fades instead of 5, and burns 1% per tick instead of 2%.\n\n -- The SNOWY cannon doesn't launch you as high.\n\n -- After a SMACK DOWN, your specials come back a little sooner than your attacks.\n\n -- The death ray needs a much stronger sideways launch, and even more if you're also launched high."
                    },
                    {
                        title: "FIXES",
                        body: " -- ANGLER's GRAPPLE reels people all the way in again. The fast pull used to make them crash into him and bounce right back out.\n\n -- HOOKER points his crowbar right at whoever he's holding, even at an angle.\n\n -- TRAPPER's net can't skip past a wall when you throw it right next to one.\n\n -- LAWNMOWER's EJECT explodes the moment it reaches the edge of the map.\n\n -- A SNOWY cannonball that LONGSWORD bats into someone pops off them and arcs down instead of dropping straight down.\n\n -- Players who left the online menu and came back show up in the invite list again without a refresh."
                    }
                ]
            },
            {
                date: "11/10/26",
                entries: [
                    {
                        title: "SETTINGS",
                        body: "There's a gear in the top right of every screen now. Tap it to change the master volume, the volume of sounds in matches, and on touchscreens, whether you play with the DPAD or the THUMBSTICK.\n\n In a match the gear pauses the game like the home button used to, and the pause menu has a settings button right in the middle."
                    },
                    {
                        title: "BETTER PHONE CONTROLS",
                        body: "Double jumps and SMACK DOWNs on phones were a pain, so the thumbstick only moves you left and right now. Jump and downslam with the new up and down buttons on the right, next to B, S, A and ALT.\n\n We also blocked a bunch more nasty names online, including sneaky misspellings."
                    },
                    {
                        title: "PRIVATE LOBBIES",
                        body: "Want to play with just your friends? Turn on PRIVATE when you create a lobby and it won't show up in BROWSE LOBBIES. Hit INVITE to see everyone waiting in the online menu and send them an invite.\n\n They get a popup to ACCEPT or DECLINE, and nobody gets in without one."
                    },
                    {
                        title: "TIMED BLOCKS",
                        body: "Blocking is all about timing now. Put your block up right as the hit lands and whoever swung at you is stuck for way longer. Hold it the whole time and they barely freeze.\n\n MALLET HAMMERMAN's swing hits harder and stuns longer, LAWNMOWER's plow barely chips your shield anymore, and you need to be near a ledge to grab it again."
                    },
                    {
                        title: "LIVES ON THE SCOREBOARD",
                        body: "The score that pops up after a KO now shows how many lives everyone has left, no matter how many players are in the match. 1v1s used to show KOs instead.\n\n The numbers are colored to match each player too, so you can tell at a glance who's who."
                    },
                    {
                        title: "FORFEIT BUTTON",
                        body: "Playing online on your phone? There's a FORFEIT button in the top right now. Tap it twice to leave the match, but it counts as a loss.\n\n The online menu got some love too: map previews in the stage picker, a red fighter panel while your fighter is locked in, and a separate BACK button for getting around."
                    },
                    {
                        title: "MORE SQUISH",
                        body: "Squash and stretch hit 1.5x harder now, and afterimages stretch along with you. The home button in matches is smaller and the pause menu is centered.\n\n The main menu buttons line up with the shadow and slide in faster, and a bunch of names of infamous people are now blocked online."
                    }
                ]
            },
            {
                date: "11/9/26",
                entries: [
                    {
                        title: "ONLINE LOBBIES",
                        body: "Online got a big upgrade! Hit ONLINE and pick CREATE LOBBY, QUICK 1V1 or BROWSE LOBBIES. Make your own lobby with a name, a gamemode, a stage and any modifiers you want, then start it once everyone's in.\n\n QUICK 1V1 just pairs you with whoever has been waiting the longest. INFINITE BRIDGE stays offline, and you can't turn off both killzones online, so matches always end."
                    },
                    {
                        title: "1V1V1, 2V2 AND 1V1V1V1",
                        body: "Up to 4 players can fight online now! Everyone gets 3 lives. In free for all the last one standing wins, and in 2v2 the last team standing wins, with no friendly fire.\n\n 1v1v1 is red, green and blue, 1v1v1v1 adds yellow, and 2v2 is red vs blue. Every stage has room for 4 fighters too."
                    },
                    {
                        title: "MODIFIER INTRO",
                        body: "Matches with modifiers now kick off by sliding in a card for each one, so everyone knows what they're getting into. Modifiers that get cancelled by another one flash red and drop out."
                    },
                    {
                        title: "PULL CORD + SPEED",
                        body: "LAWNMOWER can't cut grass or fire CLIPPINGS with his PULL CORD anymore, and his clippings reset when he loses the mower.\n\n The speed limit went way up, the camera locks onto you at crazy speeds, name tags and weapons keep up with you, and you can ledge grab from anywhere off the map."
                    }
                ]
            },
            {
                date: "11/8/26",
                entries: [
                    {
                        title: "CUSTOM DAMAGE + SPEED",
                        body: "Pick your own numbers! CUSTOM DAMAGE and CUSTOM SPEED each come in three sizes: S, A and R. Click the box on the card to raise the amount, and it loops back around after the max.\n\n CUSTOM DAMAGE S goes all the way to 50x, A goes to 10x, and R is for the tiny 0.1x to 1x range. CUSTOM SPEED S goes up to +5000%, A to +500% and R to +100%. Turn on more than one and they stack."
                    },
                    {
                        title: "NO GRAVITY + FRICTION",
                        body: "Remember the hitstun bugs? They're a feature now. Nothing pulls you down and nothing slows you down, so you just keep going.\n\n Pressing the way you're already moving keeps your speed, and pressing against it instantly flips you the other way at full speed. Downslam is your only ticket back to the floor."
                    },
                    {
                        title: "NO KILLZONES",
                        body: "NO VERTICAL KILLZONE and NO HORIZONTAL KILLZONE get rid of the kill zones on those sides, and the camera will follow you out into the void.\n\n Click COLLISION on the card and those edges become solid walls instead. Turn both modifiers on and nobody can get KO'd at all, so good luck ending that match."
                    },
                    {
                        title: "HIGH-SPEED CRASHES",
                        body: "Going really fast now looks and feels like it. Fighters stretch out as they speed up, and if you slam sideways into something above 12 blocks per second you squish, bounce back the way you came and get stunned for a moment. Floors and ceilings just squish you.\n\n Downslams, directional specials, grabs and SMACK DOWN are safe."
                    },
                    {
                        title: "REAL SPEEDOMETERS + FAST",
                        body: "The INFINITE BRIDGE speedometers now show your real speed. Those crazy 2000+ blocks per second readings were never real: they only showed up during hit freeze, before you actually moved. Best speeds start over from 0, but your best distances are safe. The camera also keeps up at extreme speeds now, so you won't vanish off screen.\n\n HYPERACTIVE is now called FAST, and the old FAST is gone."
                    }
                ]
            },
            {
                date: "11/5/26",
                entries: [
                    {
                        title: "INFINITE BRIDGE",
                        body: "New modifier! Turn on INFINITE BRIDGE and you fight on a snowy bridge that never ends. No platforms, no side blast zones, just road. Speedometers show how fast you're going in blocks per second, plus your top speed, average, distance and your best ever run with each fighter. Press V or click VIEW to switch the camera between P1, P2 and both.\n\n Map select also got a makeover: maps scroll on a vertical wheel with big cards, and pressing NEXT swipes down to a bigger, easier to read modifier page. Modifiers are now sorted and colored by how chaotic they are, and MAP HAZARDS is now WEATHER HAZARDS."
                    }
                ]
            },
            {
                date: "11/4/26",
                entries: [
                    {
                        title: "LAWNMOWER SCYTHEMAN",
                        body: "SCYTHEMAN's new variant is here, and he's here to run you over. Press attack to shove his mower into you and grind until it blows up, hit ALT to ride it around way faster, or double-tap a direction to EJECT it, sending it off on its own, speeding up until it explodes on whatever it hits.\n\n Once it blows up he's stuck with a PULL CORD for 8 seconds, so mow some grass to get it back sooner. Every bit of grass he cuts also turns into CLIPPINGS you can spray back with neutral special."
                    },
                    {
                        title: "BLOCK",
                        body: "Every fighter can block now. Hold R (P1) or Period (P2), the shoulder buttons on a controller, or the new B button on phones. A shield in your color pops up and eats every hit, with a big shield flash and a clang so you know it worked. Whoever you blocked freezes for a split second and has to wait a moment before swinging again, so hit back.\n\n It shrinks the longer you hold it and every hit takes a chunk out of it, so don't turtle forever. If it runs out it shatters, a cracked shield shows up on you, and you're stunned for a second and a half."
                    },
                    {
                        title: "SMACK DOWN",
                        body: "Tap down on the ground when your opponent is close and you'll grab them and slam them into the floor. They get squashed flat and float up and away from you, and you need a second to recover, so chase them down for the follow-up. Blocking stops it, though."
                    },
                    {
                        title: "LEDGE GRAB",
                        body: "Knocked off the stage? Press attack near a platform's edge to hang on. Hanging is risky since you can still get hit off, but press any button (except down) to climb up and dash forward, and nothing can stop that climb and dash. It shoves whoever's camping the edge out of your way. Press down to let go."
                    },
                    {
                        title: "SMARTER CPUS",
                        body: "The CPU knows how to block now too, and on the new VERY HARD it reads your specials and combos and blocks them before they land. VERY HARD is the old full-strength CPU with everything turned on. HARD got a little easier: it blocks, but skips SMACK DOWN and LEDGE GRAB and won't chase you off the stage. HARD and VERY HARD CPUs also know to jump out of GUNMAN's MINI now.\n\n HAMMERMAN CPUs finally use walls, heal from a safe spot and time their swings properly."
                    },
                    {
                        title: "MORE CHANGES",
                        body: "MALLET's swing reaches a little further, and SLEDGEHAMMER's QUICKSLAM follow-up chases the target now so it stops whiffing. Big launches at 100%+ and 150%+ freeze the screen for a moment on hit, so they feel way heavier, and the DEATH RAY needs a harder launch to fire. GRUELING SLAM's air pin is down to 2 seconds.\n\n Friends on the same wifi can play each other online again, since the one-match limit is per device now instead of per connection. Online chat lets you stack up to 3 messages at once. TRAPPER's netted victims can't be shoved across the floor anymore, and big spikes don't send you through platforms."
                    }
                ]
            },
            {
                date: "11/2/26",
                entries: [
                    {
                        title: "THUMBSTICK + TUNING",
                        body: "Phones get a real thumbstick now instead of the four arrow buttons, both online and against the CPU. Attack and special stay right where they were.\n\n Getting launched has a slight upward curve while you're in hitstun now, so it doesn't look like you're gliding in a straight line anymore. GUNMAN's MINI does 0.7% a bullet and he barely falls while it's landing. CHUCK hits way harder, stuns for a moment, and comes back twice as fast. SLEDGEHAMMER can't swing through his own steel wall anymore, and the downslam afterimage stops the moment you attack or get hit."
                    },
                    {
                        title: "GRUNT IS NOW CRAZER",
                        body: "GUNMAN's one and only variant has a new name: GRUNT is now CRAZER. Same gun, same MINI, same chaos, just a name that fits him better."
                    },
                    {
                        title: "CHAT KEYBINDS",
                        body: "You can bind quick chat messages to number keys now. Open chat, hover any message and press 0-9 to bind it, then press that number mid-match to send it instantly. Your key shows up next to the message so you don't forget, and only you can see it. Press the same number on it again to unbind. Your binds are saved, so they're still there next time.\n\n Online is a bit tighter too: only one player per connection can host or play at a time, and if you tab out you stop counting as WAITING. LAN play is gone for now, so online always uses the public server. The server also got lighter, so it can run more matches at once."
                    }
                ]
            },
            {
                date: "11/1/26",
                entries: [
                    {
                        title: "SMOOTHER ONLINE",
                        body: "Online matches don't microfreeze anymore every time your connection hiccups. Your game now keeps a tiny buffer of what the server sends and plays it back at a steady pace, so things stay smooth instead of stopping and then jumping ahead.\n\n There's also a brand new fast connection running next to the old one. When a bit of data gets lost, the game just skips past it instead of freezing until it shows up again, and the old connection quietly fills in the gaps. Your button presses use both too. It all goes through a relay, so nobody sees anyone's IP.\n\n Leaving a match for the main menu also disconnects you properly now, so you don't count as online after you've left."
                    },
                    {
                        title: "LIGHTER + NAME FILTER",
                        body: "The game uses a good chunk less memory, which helps on phones and older laptops. The sandstorm wind and AXEMAN's chainsaw are short seamless loops now, and a bunch of sounds that were stereo for no reason are mono. You won't hear a difference.\n\n FISHERMAN's match intro is gone. It didn't look great and it was the single biggest image in the game. He still slams down onto his spawn like everyone else.\n\n The name filter now catches names that swap the first letters of two words, and it stops blocking normal words like DICKENS, COCKTAIL and PEACOCK."
                    },
                    {
                        title: "PLUNGE IS NOW SLIDE",
                        body: "SLATEMAN's PLUNGE got reworked and renamed to SLIDE. His arm twists around, pulls out a dagger, then tucks it back in, and the whole thing lasts about 3 and a half seconds.\n\n The dagger only hurts (and still applies PLUNGED) while it's actually out, and holding left or right then sends him off at 1.5x speed. He doesn't move on his own anymore, so you steer the whole thing. Once he starts putting it away he slows back down.\n\n Pulling the dagger out and putting it back are little slashes of their own, so anyone who tries to punish him on either end gets swatted away. He can't do anything else until the whole SLIDE is over."
                    },
                    {
                        title: "CONTROL FIXES",
                        body: "Phone controls could suddenly stop responding until you switched tabs and came back. That's fixed, no tab hopping needed. Your thumb drifting off a button also doesn't drop the input anymore, and you can slide between buttons without lifting.\n\n Every now and then a fighter would just stop being able to attack for the rest of the match. That's fixed too, and as a safety net nobody can get locked out of attacking for more than a few seconds unless they're actually stunned.\n\n You can aim each hit of a combo again, so your ender or tilt goes wherever you're holding instead of where the combo started."
                    },
                    {
                        title: "NAME FILTER FIXES",
                        body: "Swapping a vowel for a random number, symbol, dot or space doesn't get a bad name past the filter anymore, and neither does just leaving the vowel out or spelling it how it sounds. Keep it clean out there.\n\n If your name gets turned down, the name box now shakes and turns red instead of flashing a message you'd probably miss."
                    },
                    {
                        title: "COMBO FIXES",
                        body: "Push attacks can't fire the DEATH RAY anymore. Running into someone and swinging was never supposed to be a KO move.\n\n You also can't swap your launch direction mid-combo anymore. Once your jab stuns someone, the rest of the combo sends them the way it started instead of wherever you turn to at the last second. This was behind a lot of nasty combos, especially from the HARD CPU.\n\n SLATEMAN's rock now audibly breaks every time he cracks into a new phase, so you can hear when he's getting fragile. He also used to stay fragile after losing a stock. Now he's back to full toughness every respawn. His arms also come straight out of his body when he punches up or down instead of floating off to the side."
                    },
                    {
                        title: "DASH FIXES",
                        body: "AXEMAN's CLEAVE could sometimes hit twice in one dash. It only ever hits once now.\n\n LUNGE and QUICKSTEP were shredding through walls. If your opponent was hiding behind a plank, every dash would chew through it way faster than it should. Now a dash only damages a wall once."
                    },
                    {
                        title: "CPU DIFFICULTY",
                        body: "CPUs have difficulty levels now: EASY, NORMAL and HARD. Pick one above the CPU's box on character select (SIMULATION gets one for each CPU). EASY and NORMAL react slower, let some openings go, and don't edgeguard as hard. HARD is the same CPU you've been fighting.\n\n SIMULATION looks different too. Both CPUs are grey in the match, and on character select CPU 1 is black and CPU 2 is white so you can keep track of who's who.\n\n GUNMAN CPU stopped trying to point its minigun up and down. It only fires sideways, so now it waits until you're level with it."
                    },
                    {
                        title: "SCYTHEMAN REWORK",
                        body: "MOW is gone. SCYTHEMAN's DIR SPECIAL is now GRUELING SLAM: a giant white scythe rises over his head and whips down in front of him tip first, fast enough to actually connect. Land it and they take 20% and get PINNED to the ground for 1 second. Catch them in the air and they get slammed down way faster than a downslam first, then pinned for a whole 3 seconds. Hit them while they're pinned and they're free, so pick your moment.\n\n SOW is back as his NEUTRAL SPECIAL, and it's way better: every toss throws 7 seeds instead of 3, and you can throw them back to back as fast as you can press it. Every seed that lands on the ground or a platform grows grass right there.\n\n Grass cuts don't make him hit harder anymore. Instead every cut makes him 1% harder to launch, all the way up to twice as tough at 100 cuts, and a shield flashes on him that gets bluer the tougher he gets. Grass only grows on the ground and platforms now, and every normal swing cuts it, grown or not. Your opponent can mow your lawn too, but only your own cuts count for you."
                    },
                    {
                        title: "DROP-IN STARTS",
                        body: "Nobody just stands around at the start of a match anymore. Both fighters downslam in from above and crash right through any platforms in the way, then do their intro."
                    }
                ]
            },
            {
                date: "10/30/26",
                entries: [
                    {
                        title: "COMBAT + NAME FIXES",
                        body: "No more trading hits forever! Fighters could hit back the exact moment they got hit, so two fighters (bots especially) would stun each other over and over. Getting hit also sometimes ended your stun early, which is how people were breaking out of 3-hit combos. Both are fixed.\n\n Specials with a delayed hit, like PLUNGE and the QUICKSLAM follow-up, get cancelled if you're hit before they land.\n\n P1 can't fall through the floor at the start on DESERT ARENA anymore.\n\n Online names are plain English letters and numbers only now, and the name filter is a lot harder to sneak past."
                    },
                    {
                        title: "SLATEMAN UPDATE",
                        body: "SLATEMAN got new, better arms! He punches with one fist, then the other, and finishes the combo with a big overhead slam.\n\n His \"the more hurt, the faster\" thing never actually worked. Now it does: he starts a bit slow, hits normal speed around 50% KB and keeps speeding up from there (while hitting softer).\n\n PLUNGE now carries him forward at normal speed. Hold left or right during it and his KB speed kicks in on top, so a hurt SLATEMAN plunges way faster.\n\n SLEDGEHAMMER's QUICKSLAM follow-up now always spikes toward the side you quickslammed, and its stun doesn't grow with KB anymore."
                    },
                    {
                        title: "TRAPPER FISHERMAN",
                        body: "The TRAPPER variant of FISHERMAN is here! He stabs with a harpoon, and when a stab lands the harpoon stays stuck in your opponent for a few seconds.\n\n He only carries 3 harpoons (the ones on his back are your spares), and every one he sticks in someone or throws is gone until it grows back, one every 3 seconds. Run out and he's down to his fists, and his third hit is just a weak shove instead of a pin.\n\n His third stab doesn't launch, it PINS them to the floor for 1 second. Pin someone in the air and they get slammed down faster than a downslam.\n\n Pressing the SPECIAL key throws harpoons like javelins, one every half second. They hit hard, but the knockback never grows, so they won't KO on their own.\n\n His DIR SPECIAL throws a NET. Catch someone with it and they're NETTED for 3 seconds. If it misses and lands on the ground it stays there, and whoever walks into it gets NETTED for 3 seconds too."
                    },
                    {
                        title: "BALANCE + FIXES",
                        body: "ANGLER and MALLET finally have real tilts instead of repeating their basic attack.\n\n Combo enders always have the full recovery now, so fast fighters can't mash straight into the next combo.\n\n Red VIOLENT launches start at 150% now, and at 200%+ launches fire a purple DEATH RAY. You can't attack during the death ray freeze anymore, and pulls and explosions can't trigger it."
                    }
                ]
            },
            {
                date: "10/22/26",
                entries: [
                    {
                        title: "FISHERMAN REWORK",
                        body: "FISHERMAN has arms now and has been redesigned, with a thinner fishing line and an intro animation where he spins his rod.\n\n The hook isn't absurdly huge anymore. Instead it snaps to a player in its hit range, and the line curves more. If the hook falls below the platform it's hooking onto, it curves upward a bit.\n\n The line now reels in instead of instantly disappearing, and reeling/pulling it in has its own quick animation of lifting the rod up.\n\n Overall the ability is much more concise and easier to use, and FISHERMAN attacks faster (not as fast as DAGGER though)."
                    },
                    {
                        title: "BETTER GAME EFFECTS + MENU INTRO",
                        body: "An attempt to add better game effects and a menu intro animation.\n\n Hits now spray tiny white particles from the side that got hit. At 100% KB and up, getting launched leaves a white ghost trail and smoke and shakes the screen. At 200% and up it gets VIOLENT: a red ghost trail and a severe screen shake.\n\n Fighters at 100%+ pulse red, landings and double jumps kick up dust, KOs fire a beam back into the arena, and respawns flash in.\n\n Winning now shows a GAME! screen and a results panel with KOs, max KB and damage dealt.\n\n The menu slides in from the sides, and the UI uses the same colors and fonts everywhere."
                    }
                ]
            },
            {
                date: "10/18/26",
                entries: [
                    {
                        title: "HAMMERMAN REDESIGN!",
                        body: "MALLET HAMMERMAN has been redesigned with more detailed animations and an intro animation, just like swordman."
                    }
                ]
            },
            {
                date: "10/16/26",
                entries: [
                    {
                        title: "QUICK CHAT + NAME FILTER",
                        body: "Limited selection of messages are now present when playing online multiplayer, inappropriate usernames have been filtered."
                    },
                    {
                        title: "SWORDMAN REDESIGN!",
                        body: "Later, all characters will recieve a redesign, right now swordman has more detailed animations and an intro animation."
                    }
                ]
            },
            {
                date: "10/14/26",
                entries: [
                    {
                        title: "KEYBINDS HAVE BEEN CHANGED!",
                        body: "THE SPECIAL KEY IS NO LONGER RIGHT/LEFT ALT, IT IS NOW Q and /, CHAINSAW'S BUILDMODE IS NOW USING ALT INSTEAD."
                    },
                    {
                        title: "THE JUNGLE",
                        body: "The jungle map has finally released! First one with 3 platforms"
                    },
                    {
                        title: "MUTLIPLAYER",
                        body: "YOU CAN FINALLY PLAY ONLINE???? Yes and a server has been made in NY, and if you're willing to make one for your own better connectivity, read SERVER_SETUP.md in https://github.com/Arvin2A/BlockBattle/blob/main/SERVER_SETUP.md."
                    }
                ]
            },
            {
                date: "10/12/26",
                entries: [
                    {
                        title: "DAGGER SWORDMAN",
                        body: "The DAGGER variant of SWORDMAN has been added to the game."
                    },
                    {
                        title: "MALLET AND SLEDGEHAMMER WALL",
                        body: "Pressing the SPECIAL key (Q / '/' for keyboard) for hammerman can now place strong vertical walls. "
                    },
                    {
                        title: "CROWBARMAN's GRAB",
                        body: "CROWBARMAN can NO LONGER GRAB ON OBJECTS."
                    },
                    {
                        title: "SFX",
                        body: "UI selection SFX and plank placement SFX has been revamped."
                    },
                    {
                        title: "LIGHT HITS",
                        body: "If you've NEVER noticed, you can perform light hits by moving a bit then attacking in quick sucession.\n\n This form of attack has been buffed, and now stuns for longer meaning they are ACTUALLY GOOD NOW?"
                    },
                    {
                        title: "OTHER",
                        body: "PLEASE contact me at zamanarvin@sewanhakschools.org or zamanarvin711@gmail.com for suggestions, I really need to get things going now. And bugs too."
                    }
                ]
            },
            {
                name: "NEUTRAL SPECIALS + CONTROLLERS",
                date: "10/10/26",
                entries: [
                    {
                        title: "CONTROLLER SUPPORT",
                        body: "You can play with a controller now, and use it to get around the menus too."
                    },
                    {
                        title: "NEUTRAL SPECIALS",
                        body: "Neutral specials are on the way for every fighter. GUNMAN goes first with a grenade throw, and CHAINSAW can quickly build a plank while airborne.\n\n GUNMAN's grenade got toned down a day later."
                    },
                    {
                        title: "FISHERMAN'S HOOK",
                        body: "The hook's lag is patched, and it can grapple onto platforms now."
                    },
                    {
                        title: "SMOOTHER SCREENS",
                        body: "Screens fade into each other now instead of cutting straight over."
                    }
                ]
            },
            {
                name: "CHAINSAW AXEMAN",
                date: "10/06/26",
                entries: [
                    {
                        title: "CHAINSAW",
                        body: "AXEMAN's CHAINSAW variant is playable. Cut wood with it, fill up the wood meter and build planks out of it.\n\n Planks can be built anywhere now, not just on top of platforms."
                    },
                    {
                        title: "ANOTHER GUN",
                        body: "GUNMAN's special is revamped into ANOTHER GUN."
                    }
                ]
            },
            {
                name: "GUNMAN",
                date: "10/05/26",
                entries: [
                    {
                        title: "GUNMAN",
                        body: "GUNMAN joins the roster with the STANDARD ISSUE variant. Modern conflicts need modern solutions, just use a gun."
                    },
                    {
                        title: "VARIANT PICKING",
                        body: "Character select shows each fighter's variants now, with bigger buttons so they're easier to pick."
                    },
                    {
                        title: "BALANCE",
                        body: "SLEDGEHAMMER hits harder, and SLATEMAN's resistance was adjusted."
                    }
                ]
            },
            {
                name: "SLEDGEHAMMER",
                date: "10/04/26",
                entries: [
                    {
                        title: "SLEDGEHAMMER",
                        body: "The first working variant is here: SLEDGEHAMMER for HAMMERMAN. He's a heavy hitter with slower attacks and movement, but killer damage.\n\n His special is QUICKSLAM, a slam that sends them flying up. Try jumping right after using it."
                    }
                ]
            },
            {
                name: "ALPHA BEGINS",
                date: "10/01/26",
                entries: [
                    {
                        title: "ALPHA",
                        body: "BLOCK BATTLE is officially in alpha. A lot of cleanup happened behind the scenes to get ready for new fighters and variants."
                    },
                    {
                        title: "STORMS",
                        body: "Weather storms have their own sound now."
                    },
                    {
                        title: "BALANCE",
                        body: "MOW reaches further, and attacks reach less far straight up unless you're actually facing up."
                    }
                ]
            },
            {
                name: "MEGA PATCH",
                date: "09/29/26",
                entries: [
                    {
                        title: "ABOUT PRE-ALPHA",
                        body: "These notes were written later from the game's history, so some smaller changes might be missing and the dates are when the changes landed."
                    },
                    {
                        title: "SCYTHEMAN REWORK",
                        body: "SCYTHEMAN grows grass now, and every cut makes his hits stronger. MOW is a quick swipe through the grass that hits twice as hard inside a patch."
                    },
                    {
                        title: "DOWNSLAM",
                        body: "Press down in the air to slam into the ground and hit anyone close to where you land."
                    },
                    {
                        title: "HIT FREEZE",
                        body: "Big hits freeze the action for a split second so you can feel them land."
                    },
                    {
                        title: "SOUNDS AND BOTS",
                        body: "New sound effects all over, and the bots got smarter.\n\n You can also pick a random map now."
                    }
                ]
            },
            {
                name: "NEW DOMAIN",
                date: "09/10/26",
                entries: [
                    {
                        title: "NEW DOMAIN",
                        body: "BLOCK BATTLE has its own domain now: https://blockbattle.gamer.gd. It used to live at arvin2a.github.io/BlockBattle, and links to the new one show a proper embed on Discord."
                    },
                    {
                        title: "WEATHER",
                        body: "Two new modifiers bring weather into the match: a sandstorm and a blizzard."
                    },
                    {
                        title: "AUDIO FIXES",
                        body: "Sound works properly in the browser now, after a few rounds of fixes."
                    }
                ]
            },
            {
                name: "SUPER BIG UPDATE",
                date: "09/09/26",
                entries: [
                    {
                        title: "CROWBARMAN",
                        body: "CROWBARMAN joins the roster. His special is GRAB: hold them in place for 3 seconds, then press attack again to fling them. It has a stupidly long range."
                    },
                    {
                        title: "SNOWY AND MAP SELECT",
                        body: "There's a map select screen now, and the first new map with it: SNOWY."
                    },
                    {
                        title: "MODIFIERS",
                        body: "Matches can have modifiers: SUDDEN DEATH, DOUBLE DAMAGE, HYPERACTIVE, SLUGGISH and FAST."
                    },
                    {
                        title: "READY AND HOME",
                        body: "Character select has a READY bar, and there's a button to go back home from a match."
                    }
                ]
            },
            {
                name: "SNAPSHOT",
                date: "06/27/26",
                entries: [
                    {
                        title: "NEW SCREENS",
                        body: "The home screen, character select and the match itself were split into their own screens, which makes them faster and easier to add to."
                    },
                    {
                        title: "SMARTER BOTS",
                        body: "The bots were rebuilt and play a lot better."
                    },
                    {
                        title: "AXEMAN CHARGE POSE",
                        body: "AXEMAN has a new pose for charging up his swing."
                    }
                ]
            },
            {
                name: "BOTS",
                date: "06/12/26",
                entries: [
                    {
                        title: "PLAY VS CPU",
                        body: "You can fight a bot now with PLAY VS CPU. Over the next few days bots got patched so they can't be cheesed as easily."
                    },
                    {
                        title: "VISUALS",
                        body: "A new game font, and a fade over the home screen so the buttons stand out."
                    },
                    {
                        title: "BALANCE AND FIXES",
                        body: "AXEMAN's CLEAVE is more accurate, side specials are faster and land more reliably, and the stage edges were adjusted."
                    }
                ]
            },
            {
                name: "MOBILE + TILTS",
                date: "06/08/26",
                entries: [
                    {
                        title: "MOBILE CONTROLS",
                        body: "Mobile is back, with on-screen buttons for both players, and you can switch between touch and keyboard."
                    },
                    {
                        title: "TILTS AND LIGHT ATTACKS",
                        body: "Tilt attacks have a cooldown, and the controls screen explains tilts and light attacks."
                    },
                    {
                        title: "BALANCE AND FIXES",
                        body: "HAMMERMAN does more damage, the ground has a thicker hitbox so you don't fall through it, and double jumping was fixed for both players."
                    }
                ]
            },
            {
                name: "NEW HOME SCREEN",
                date: "06/01/26",
                entries: [
                    {
                        title: "NEW HOME SCREEN",
                        body: "The home screen got redrawn into the one you know now."
                    },
                    {
                        title: "BALANCE",
                        body: "SLATEMAN reaches further and his last PLUNGE hit is stronger, tilts launch further, and HAMMERMAN's heal only works when he lands a hit."
                    },
                    {
                        title: "FIXES",
                        body: "Getting knocked out resets your KB, and SLATEMAN's PLUNGE doesn't lag the game anymore. PLUNGED fighters have a new aura."
                    }
                ]
            },
            {
                name: "MAJOR TEST RELEASE",
                date: "05/31/26",
                entries: [
                    {
                        title: "ABOUT INDEV",
                        body: "These notes were written later from the game's history, so some smaller changes might be missing and the dates are when the changes landed."
                    },
                    {
                        title: "SLATEMAN",
                        body: "SLATEMAN joins the roster. He starts with extra resistance, and the more damage he takes the faster he gets, but the less damage he deals.\n\n His special is PLUNGE: it makes them take 100% more knockback from the next hits for 2.5 seconds."
                    },
                    {
                        title: "TILT ATTACKS",
                        body: "Tilt attacks are in, so tapping a direction then attacking does a different swing."
                    }
                ]
            },
            {
                name: "MOBILE TEST",
                date: "05/26/26",
                entries: [
                    {
                        title: "MOBILE",
                        body: "Mobile support was tried out for a few days, then turned off again until it was ready."
                    },
                    {
                        title: "BALANCE",
                        body: "SCYTHEMAN got toned down, FISHERMAN's hook got bigger, and hitstun lasts longer the more KB someone has."
                    }
                ]
            },
            {
                name: "SCYTHEMAN + HAMMERMAN",
                date: "05/23/26",
                entries: [
                    {
                        title: "SCYTHEMAN",
                        body: "SCYTHEMAN joins the roster. His special is MOW: throw a bigger scythe like a boomerang that stuns them."
                    },
                    {
                        title: "HAMMERMAN",
                        body: "HAMMERMAN joins the roster. Every hit is a knockback attack, and his special SIPHONING REPAIR lets out 3 strikes that siphon KB from them."
                    },
                    {
                        title: "COUNTDOWN AND POLISH",
                        body: "Matches start with a countdown, the stage has an extra platform, and character select was reworked with an arena preview and key guides for both players."
                    }
                ]
            },
            {
                name: "CHARACTER SELECT + FISHERMAN",
                date: "05/20/26",
                entries: [
                    {
                        title: "CHARACTER SELECT",
                        body: "There's a character select screen now, so you aren't stuck with the same two fighters."
                    },
                    {
                        title: "FISHERMAN",
                        body: "FISHERMAN joins the roster, using his fishing rod as a whip. His special is GRAPPLE: throw the hook far for a chance to reel them in."
                    }
                ]
            },
            {
                name: "CAMERA + MAP REWORK",
                date: "05/11/26",
                entries: [
                    {
                        title: "DYNAMIC CAMERA",
                        body: "The camera follows the fight now, zooming and moving to keep both fighters in view."
                    },
                    {
                        title: "MAP REWORK",
                        body: "The stage was reworked, the ring-out edges were pushed further out, and there's a restart button."
                    },
                    {
                        title: "BALANCE AND FIXES",
                        body: "AXEMAN got buffed, side specials can't hit more than once per use, and LUNGE was fixed."
                    }
                ]
            },
            {
                name: "HOME SCREEN",
                date: "05/07/26",
                entries: [
                    {
                        title: "HOME SCREEN",
                        body: "The game has its first home screen."
                    },
                    {
                        title: "MORE MOVES",
                        body: "Double jumps, a push attack, a super swing and a third combo hit."
                    },
                    {
                        title: "KB DISPLAY",
                        body: "KB shows as a percentage with one decimal, and the winner gets a banner."
                    }
                ]
            },
            {
                name: "FIRST BUILD",
                date: "05/01/26",
                entries: [
                    {
                        title: "THE BEGINNING",
                        body: "BLOCK BATTLE starts here: a stage with ground and platforms, and two fighters, SWORDMAN and AXEMAN, swinging at each other.\n\n Each fighter's KB shows in a box at the top of the screen."
                    }
                ]
            }
        ];

        const upcomingEntries = [
            {
                title: "LUMBERER, DAGGER + LANDSCAPER REDESIGNS",
                body: "AXEMAN's LUMBERER, SWORDMAN's DAGGER and SCYTHEMAN's LANDSCAPER are getting redesigned, and all three will finally have arms."
            },
            {
                title: "3 MORE SECRET ACHIEVEMENTS",
                body: "Three more secret achievements are on the way. You'll have to find them yourself."
            }
        ];

        const changelogBox = this.add.rectangle(
            190, 300, 340, 450, 0x111111, 0.88
        ).setStrokeStyle(3, 0x686868);

        const changelogBlurbTitle = this.add.text(
            40, 135, "LATEST UPDATE", {
                fontFamily: "VCROSD",
                fontSize: "24px",
                fill: changelogColor,
                stroke: "#000000",
                strokeThickness: 5
            }
        );

        const changelogBlurb = addLinkText(this,
            40, 180,
            "SAND ROCKMAN is here with sand slashes, a shattering GLASS FIST, dust devils and sinkholes. Blocking is all about timing now: block right as a hit lands to stun the attacker, or hold it early to shove them away. HAWK GRAB lets you SMACK DOWN people in midair, GUNMAN CHARGER gets POWER SHOT, DAGGER gets up and down abilities that can KO, and LANDSCAPER's cut grass flies at people.",
            {
                fontFamily: "VCROSD",
                fontSize: "16px",
                color: "#ffffff",
                stroke: "#000000",
                strokeThickness: 3,
                lineSpacing: 8,
                wrap: { mode: "word", width: 300 }
            }
        );

        const openChangelogText = this.add.text(
            190, 505, "[ VIEW FULL CHANGELOG ]", {
                fontFamily: "VCROSD",
                fontSize: "13px",
                fill: "#aaaaaa"
            }
        ).setOrigin(0.5).setInteractive({ useHandCursor: true });

        let changelogOpen = false;
        let changelogModalObjects = [];
        let changelogPanel = null;

        const openChangelog = () => {
            if (changelogOpen) return;
            changelogOpen = true;

            const dim = this.add.rectangle(
                500, 300, 2000, 1200, 0x000000, 0.78
            ).setDepth(2000).setInteractive();

            const modalBackground = this.add.rectangle(
                500, 300, 850, 520, 0x151515, 1
            ).setStrokeStyle(4, 0x686868).setDepth(2001);

            const modalTitle = this.add.text(
                500, 65, "BLOCK BATTLE!! -- CHANGELOG", {
                    fontFamily: "VCROSD",
                    fontSize: "30px",
                    fill: "#ffffff",
                    stroke: "#000000",
                    strokeThickness: 5
                }
            ).setOrigin(0.5).setDepth(2002);

            const tabs = chapterTabs(changelogUpdates, upcomingEntries);

            const upcomingIndex = tabs.length - 1;
            let chapterIndex = 0;

            const makeTabBox = (x, width, label) => {
                const box = this.add.rectangle(
                    x, CHANGELOG_TAB.y, width, CHANGELOG_TAB.height, 0x202020
                ).setStrokeStyle(2, 0x444444)
                    .setDepth(2002)
                    .setInteractive({ useHandCursor: true });

                const text = this.add.text(
                    x, CHANGELOG_TAB.y, label, {
                        fontFamily: "VCROSD",
                        fontSize: "16px",
                        fill: "#aaaaaa"
                    }
                ).setOrigin(0.5).setDepth(2003);

                return { box, text };
            };

            const chapterSlot = { ...makeTabBox(CHAPTER_SELECT.x, CHAPTER_SELECT.width, tabs[chapterIndex].label), tabIndex: () => chapterIndex };
            const upcomingSlot = { ...makeTabBox(CHAPTER_SELECT.upcomingX, CHAPTER_SELECT.upcomingWidth, tabs[upcomingIndex].label), tabIndex: () => upcomingIndex };
            const tabObjects = [chapterSlot, upcomingSlot];
            const olderChapter = makeTabBox(CHAPTER_SELECT.olderX, CHAPTER_SELECT.arrowWidth, "<");
            const newerChapter = makeTabBox(CHAPTER_SELECT.newerX, CHAPTER_SELECT.arrowWidth, ">");
            const chapterArrows = [olderChapter, newerChapter];
            chapterArrows.forEach(arrow => {
                arrow.text.setFontSize(22).setColor("#ffffff");
                arrow.box.on("pointerover", () => arrow.box.setFillStyle(0x333333));
                arrow.box.on("pointerout", () => arrow.box.setFillStyle(0x202020));
            });

            const refreshChapterArrows = () => {
                let olderAlpha = 0.3;
                if (chapterIndex < CHANGELOG_CHAPTERS.length - 1) olderAlpha = 1;
                let newerAlpha = 0.3;
                if (chapterIndex > 0) newerAlpha = 1;
                [olderChapter.box, olderChapter.text].forEach(object => object.setAlpha(olderAlpha));
                [newerChapter.box, newerChapter.text].forEach(object => object.setAlpha(newerAlpha));
            };

            let activeTab = null;
            let updateIndex = 0;

            const updateLabel = update => {
                if (update.name) {
                    return `${update.name} (${update.date})`;
                }
                return `UPDATE ${update.date}`;
            };

            const selectorText = this.add.text(
                500, 140, "", {
                    fontFamily: "VCROSD",
                    fontSize: "20px",
                    fill: changelogColor,
                    stroke: "#000000",
                    strokeThickness: 3
                }
            ).setOrigin(0.5).setDepth(2003);

            const makeArrow = (x, label, step) => {
                const box = this.add.rectangle(x, 140, 44, 30, 0x202020)
                    .setStrokeStyle(2, 0x444444)
                    .setDepth(2002)
                    .setInteractive({ useHandCursor: true });
                const text = this.add.text(x, 140, label, {
                    fontFamily: "VCROSD",
                    fontSize: "22px",
                    fill: "#ffffff"
                }).setOrigin(0.5).setDepth(2003);
                box.on("pointerover", () => box.setFillStyle(0x333333));
                box.on("pointerout", () => box.setFillStyle(0x202020));
                box.on("pointerdown", () => showUpdate(updateIndex + step));
                return { box, text };
            };

            const buildPanel = (entries) => {
                const content = this.rexUI.add.sizer({
                    orientation: "y",
                    width: 740,
                    space: {
                        item: 20
                    }
                });

                for (const entry of entries) {
                    const card = this.rexUI.add.sizer({
                        orientation: "y",
                        width: 720,
                        height: 110,
                        space: {
                            left: 10,
                            right: 10,
                            top: 5,
                            bottom: 5,
                            item: 8
                        }
                    });

                    const title = this.add.text(0, 0, entry.title, {
                        fontFamily: "VCROSD",
                        fontSize: "22px",
                        fill: changelogColor,
                        stroke: "#000000",
                        strokeThickness: 3
                    }).setDepth(5000);

                    const body = addLinkText(this, 0, 0, bulletParagraphs(entry.body), {
                        fontFamily: "VCROSD",
                        fontSize: "16px",
                        color: "#ffffff",
                        lineSpacing: 8,
                        wrap: { mode: "word", width: 690 }
                    }, () => changelogPanel.getBounds()).setDepth(5000);

                    card.add(title, {
                        proportion: 0,
                        align: "left"
                    });

                    card.add(body, {
                        proportion: 1,
                        expand: true,
                        align: "left"
                    });


                    card.layout();

                    content.add(card, {
                        expand: true
                    });
                    console.log(
                        entry.title,
                        "card:", card.width, card.height,
                        "title:", title.width, title.height,
                        "body:", body.width, body.height
                    );

                }


                content.layout();

                changelogPanel = this.rexUI.add.scrollablePanel({
                    x: 500,
                    y: 340,
                    width: 790,
                    height: 330,

                    scrollMode: 0,
                    scrollDetectionMode: 1,

                    background: this.add.rectangle(
                        0, 0, 790, 330, 0x202020
                    ).setStrokeStyle(2, 0x444444),

                    panel: {
                        child: content,
                        mask: false
                    },

                    sliderY: {
                        track: this.add.rectangle(
                            0, 0, 12, 0, 0x444444
                        ),
                        thumb: this.add.rectangle(
                            0, 0, 12, 55, 0xaaaaaa
                        )
                    },

                    scroller: {
                        rectBoundsInteractive: true,
                        threshold: 5,
                        slidingDeceleration: 5000,
                        backDeceleration: 2000
                    },

                    space: {
                        left: 10,
                        right: 10,
                        top: 10,
                        bottom: 10,
                        panel: 10
                    },

                    mouseWheelScroller: {
                        focus: 2,
                        speed: 0.1
                    }
                });

                changelogPanel.layout();
                clipScrollablePanel(this, changelogPanel, { inset: 4 });
                changelogPanel.setDepth(2002);
            };

            const olderArrow = makeArrow(150, "<", 1);
            const newerArrow = makeArrow(850, ">", -1);
            const selectorObjects = [selectorText, olderArrow.box, olderArrow.text, newerArrow.box, newerArrow.text];

            const refreshSelector = () => {
                const updates = tabs[activeTab].updates;
                selectorObjects.forEach(object => object.setVisible(Boolean(updates)));
                if (!updates) return;
                selectorText.setText(updateLabel(updates[updateIndex]));
                [olderArrow.box, olderArrow.text].forEach(object => {
                    let alphaValue;
                    if (updateIndex < updates.length - 1) {
                        alphaValue = 1;
                    } else {
                        alphaValue = 0.3;
                    }
                    return object.setAlpha(alphaValue);
                });
                [newerArrow.box, newerArrow.text].forEach(object => {
                    let alphaValue2;
                    if (updateIndex > 0) {
                        alphaValue2 = 1;
                    } else {
                        alphaValue2 = 0.3;
                    }
                    return object.setAlpha(alphaValue2);
                });
            };

            const showUpdate = index => {
                const updates = tabs[activeTab].updates;
                if (!updates || index < 0 || index >= updates.length || index === updateIndex) return;
                updateIndex = index;
                this.sound.play('hover2');
                refreshSelector();
                changelogPanel?.destroy();
                buildPanel(updates[updateIndex].entries);
            };

            const selectTab = (index) => {
                if (activeTab === index) return;
                activeTab = index;
                updateIndex = 0;

                chapterSlot.text.setText(tabs[chapterIndex].label);
                refreshChapterArrows();

                tabObjects.forEach(tabObject => {
                    const active = tabObject.tabIndex() === index;
                    let fillStyle;
                    if (active) {
                        fillStyle = 0x333333;
                    } else {
                        fillStyle = 0x202020;
                    }
                    tabObject.box.setFillStyle(fillStyle);
                    let strokeStyle;
                    if (active) {
                        strokeStyle = 0xaaaaaa;
                    } else {
                        strokeStyle = 0x444444;
                    }
                    tabObject.box.setStrokeStyle(2, strokeStyle);
                    let colorValue;
                    if (active) {
                        colorValue = changelogColor;
                    } else {
                        colorValue = "#aaaaaa";
                    }
                    tabObject.text.setColor(colorValue);
                });

                changelogPanel?.destroy();
                refreshSelector();
                let buildPanelArg;
                if (tabs[index].updates) {
                    buildPanelArg = tabs[index].updates[0].entries;
                } else {
                    buildPanelArg = tabs[index].entries;
                }
                buildPanel(buildPanelArg);
            };

            const openTab = index => {
                if (activeTab !== index) this.sound.play('hover2');
                selectTab(index);
            };

            const stepChapter = step => {
                const next = chapterIndex + step;
                if (next < 0 || next >= CHANGELOG_CHAPTERS.length) return;
                chapterIndex = next;
                openTab(chapterIndex);
            };

            chapterSlot.box.on("pointerdown", () => openTab(chapterIndex));
            upcomingSlot.box.on("pointerdown", () => openTab(upcomingIndex));
            olderChapter.box.on("pointerdown", () => stepChapter(1));
            newerChapter.box.on("pointerdown", () => stepChapter(-1));

            selectTab(0);
            


            const closeX = modalBackground.x + modalBackground.width / 2 - 34;
            const closeY = modalBackground.y - modalBackground.height / 2 + 34;
            const closeBox = this.add.rectangle(
                closeX, closeY, 48, 40, 0x771c1c
            ).setStrokeStyle(2, HEX.border)
                .setDepth(2004)
                .setInteractive({ useHandCursor: true });

            const closeText = this.add.text(
                closeX, closeY, "X", textStyle('body', { fontSize: "26px" })
            ).setOrigin(0.5).setDepth(2005)
                .setInteractive({ useHandCursor: true });

            closeBox.on("pointerover", () => {
                closeBox.setFillStyle(0xc0392b);
            });

            closeBox.on("pointerout", () => {
                closeBox.setFillStyle(0x771c1c);
            });

            const modalObjects = [
                dim,
                modalBackground,
                modalTitle,
                ...tabObjects.flatMap(tabObject => [tabObject.box, tabObject.text]),
                ...chapterArrows.flatMap(arrow => [arrow.box, arrow.text]),
                ...selectorObjects,
                closeBox,
                closeText
            ];

            changelogModalObjects = modalObjects;

            const closeChangelog = () => {
                if (!changelogOpen) return;

                changelogOpen = false;
                console.log("Panel size:", changelogPanel.width, changelogPanel.height);
                console.log("Entry count:", changelogUpdates[0].entries.length);
                

                this.sound.play('hover2');
                // Remember that this browser has seen this version.
                try {
                    localStorage.setItem(
                        CHANGELOG_STORAGE_KEY,
                        CHANGELOG_VERSION
                    );
                } catch (error) {
                    console.warn(
                        "Could not save changelog version:",
                        error
                    );
                }

                changelogPanel?.destroy();
                changelogPanel = null;

                modalObjects.forEach(object => object.destroy());
                changelogModalObjects = [];
                for (const entry of modalLayoutEntries) {
                    const index = layout.indexOf(entry);
                    if (index !== -1) layout.splice(index, 1);
                }

                if (selectedIndex >= layout.length) {
                    selectedIndex = Math.max(0, layout.length - 1);
                }
            };

            
            closeBox.on("pointerdown", closeChangelog);
            closeText.on("pointerdown", closeChangelog);

            const closeLayoutEntry = {
                button: closeBox,
                action: closeChangelog
            };

            const modalLayoutEntries = [
                closeLayoutEntry,
                { button: olderChapter.box, action: () => stepChapter(1) },
                { button: chapterSlot.box, action: () => openTab(chapterIndex) },
                { button: newerChapter.box, action: () => stepChapter(-1) },
                { button: upcomingSlot.box, action: () => openTab(upcomingIndex) }
            ];

            layout.push(...modalLayoutEntries);

            this.closeChangelog = closeChangelog;
        };

        openChangelogText.on("pointerover", () => {
            openChangelogText.setColor("#ffffff");
        });

        openChangelogText.on("pointerout", () => {
            openChangelogText.setColor("#aaaaaa");
        });

        openChangelogText.on("pointerdown", openChangelog);

        let shouldShowChangelog = true;

        try {
            shouldShowChangelog =
                localStorage.getItem(CHANGELOG_STORAGE_KEY)
                !== CHANGELOG_VERSION;
        } catch (error) {
            // If storage is unavailable, show the changelog normally.
            console.warn("Could not read changelog version:", error);
        }

        if (shouldShowChangelog) {
            openChangelog();
        }


        const MENU_WARNING = 'tournamentRostering';
        const NAV_DEPTH = { menu: 1000, warning: 7000 };
        const warnThen = action => {
            let menuLayout = null;
            let menuIndex = 0;
            withWarning(this, MENU_WARNING, action, {
                onOpen: buttons => {
                    menuLayout = layout;
                    menuIndex = selectedIndex;
                    layout = buttons;
                    selectedIndex = 0;
                    if (navBox) {
                        navBox.setDepth(NAV_DEPTH.warning);
                        moveNavigationBox(this, navBox, layout[0].button);
                    }
                },
                onClose: () => {
                    layout = menuLayout;
                    selectedIndex = menuIndex;
                    if (navBox?.active) {
                        navBox.setDepth(NAV_DEPTH.menu);
                        if (layout[selectedIndex]) moveNavigationBox(this, navBox, layout[selectedIndex].button);
                    }
                }
            });
        };

        const startBox = this.add.rectangle(
            850,
            500,
            250,
            70,
            0x111111
        );
        startBox.setStrokeStyle(4, 0x000000);

        var startText = this.add.text(850, 500, 'PLAY AS 2 PLAYERS', { fontFamily: 'VCROSD', fontSize: '24px', fill: '#FFFFFF', stroke: '#000000', strokeThickness: 6 }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        
        startText.setInteractive();
        startText.on('pointerover', function () {
            startBox.setFillStyle(0xffffff);
            startBox.setStrokeStyle(4, 0xbbbbbb);
        });

        startText.on('pointerout', function () {
            startBox.setFillStyle(0x111111);
            startBox.setStrokeStyle(4, 0x000000);
        });
        const startTwoPlayers = () => warnThen(() => {
            changeBotMode(false);
            if ('audioSession' in navigator) {
                navigator.audioSession.type = 'playback';
            }
            fadeOutTo(this, () => this.scene.start('MapAndModifierSelectScene'));
        });
        startText.on('pointerdown', startTwoPlayers);
        const botBox = this.add.rectangle(
            882,
            420,
            186,
            70,
            0x111111
        );
        botBox.setStrokeStyle(4, 0x000000);

        // The arrow beside this button flips it between VS CPU and SIMULATION
        // (bot vs bot). The choice stays until the page is reloaded.
        let simulationSelected = simulationMode;
        let textArg;
        if (simulationSelected) {
            textArg = 'SIMULATION';
        } else {
            textArg = 'PLAY VS CPU';
        }
        const botText = this.add.text(
            882,
            420,
            textArg,
            {
                fontFamily: 'VCROSD',
                fontSize: '26px',
                fill: '#FFFFFF',
                stroke: '#000000',
                strokeThickness: 6
            }
        ).setOrigin(0.5);
        botText.setInteractive();

        const startBotMatch = () => warnThen(() => {
            changeBotMode(true, simulationSelected);
            fadeOutTo(this, () => this.scene.start('MapAndModifierSelectScene'));
        });
        botText.on('pointerdown', startBotMatch);

        const modeArrowBox = this.add.rectangle(770, 420, 20, 70, 0x111111);
        modeArrowBox.setStrokeStyle(4, 0x000000);
        modeArrowBox.setInteractive({ useHandCursor: true });
        const modeArrow = this.add.triangle(
            770, 420,
            9, 0,
            9, 18,
            0, 9,
            0xffffff
        ); 
       const showBotMode = () => {
            let textValue;
            if (simulationSelected) {
                textValue = 'SIMULATION';
            } else {
                textValue = 'PLAY VS CPU';
            }
            botText.setText(textValue);
            let scaleValue;
            if (simulationSelected) {
                scaleValue = -1;
            } else {
                scaleValue = 1;
            }
            modeArrow.setScale(scaleValue, 1);
        };
        showBotMode();
        const toggleBotMode = () => {
            simulationSelected = !simulationSelected;
            this.sound.play('hover2');
            showBotMode();
        };
        modeArrowBox.on('pointerdown', toggleBotMode);
        modeArrowBox.on('pointerover', () => {
            modeArrowBox.setFillStyle(0xffffff);
            modeArrowBox.setStrokeStyle(4, 0xbbbbbb);
            modeArrow.setFillStyle(0x111111);
        });
        modeArrowBox.on('pointerout', () => {
            modeArrowBox.setFillStyle(0x111111);
            modeArrowBox.setStrokeStyle(4, 0x000000);
            modeArrow.setFillStyle(0xffffff);
        });
        botText.on('pointerover', function () {
            botBox.setFillStyle(0xffffff);
            botBox.setStrokeStyle(4, 0xbbbbbb);
        });

        botText.on('pointerout', function () {
            botBox.setFillStyle(0x111111);
            botBox.setStrokeStyle(4, 0x000000);
        });

        // ONLINE is always shown. The line under it says whether the server can be
        // played on right now (see mp/serverConfig.js).
        const onlineBox = this.add.rectangle(
            885,
            340,
            180,
            70,
            0x111111
        );
        onlineBox.setStrokeStyle(4, 0x000000);

        const onlineText = this.add.text(
            885,
            330,
            'ONLINE',
            {
                fontFamily: 'VCROSD',
                fontSize: '28px',
                fill: '#FFFFFF',
                stroke: '#000000',
                strokeThickness: 6
            }
        ).setOrigin(0.5);
        const onlineStatus = this.add.text(885, 359, '', {
            fontFamily: 'GameFont',
            fontSize: '11px',
            fill: '#bbbbbb',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5);
        onlineBox.setInteractive({ useHandCursor: true });
        // Everyone connected, in a match or not. The button itself shows who's waiting.
        const onlineCount = this.add.text(885, 285, '', {
            fontFamily: FONTS.title,
            fontSize: '14px',
            fill: '#7dff8a',
            stroke: COLORS.stroke,
            strokeThickness: 4
        }).setOrigin(0.5);

        let onlineReady = false;
        const setOnlineState = (ready, label, color) => {
            onlineReady = ready;
            onlineStatus.setText(label).setColor(color);
            let alphaValue3;
            if (ready) {
                alphaValue3 = 1;
            } else {
                alphaValue3 = 0.4;
            }
            onlineText.setAlpha(alphaValue3);
            let alphaValue4;
            if (ready) {
                alphaValue4 = 1;
            } else {
                alphaValue4 = 0.6;
            }
            onlineBox.setAlpha(alphaValue4);
            if (ready) {
                onlineBox.input.cursor = 'pointer';
            } else {
                onlineBox.input.cursor = 'default';
            }
        };

        const openOnline = () => {
            if (!onlineReady) {
                this.sound.play('deny');
                return;
            }
            warnThen(() => {
                changeBotMode(false);
                fadeOutTo(this, () => this.scene.start('OnlineLobbyScene'));
            });
        };
        onlineBox.on('pointerdown', openOnline);
        onlineBox.on('pointerover', function () {
            if (!onlineReady) return;
            onlineBox.setFillStyle(0xffffff);
            onlineBox.setStrokeStyle(4, 0xbbbbbb);
        });
        onlineBox.on('pointerout', function () {
            onlineBox.setFillStyle(0x111111);
            onlineBox.setStrokeStyle(4, 0x000000);
        });
        layout.push({button: onlineBox, action: openOnline});

        if (!isOnlineConfigured()) {
            setOnlineState(false, 'NOT AVAILABLE', '#999999');
        } else {
            setOnlineState(false, 'CHECKING...', '#bbbbbb');
            const menuVisit = this.menuVisit = (this.menuVisit ?? 0) + 1;
            let checking = false;
            const refreshStatus = () => {
                if (checking) return;
                checking = true;
                fetchServerStatus().then(status => {
                    checking = false;
                    if (menuVisit !== this.menuVisit || !this.sys.isActive()) return;
                    if (!status) {
                        setOnlineState(false, 'SERVER OFFLINE', '#ff6b6b');
                        onlineCount.setText('');
                        return;
                    }
                    setOnlineState(true, `${getServerName()} - ${status.waiting ?? status.online} WAITING`, '#7dff8a');
                    onlineCount.setText(`${status.online} ONLINE`);
                });
            };
            refreshStatus();
            this.time.addEvent({ delay: ONLINE_STATUS_REFRESH_MS, loop: true, callback: refreshStatus });
        }
        layout.push({button: modeArrowBox, action: toggleBotMode});
        layout.push({button: botBox, action: startBotMatch});
        layout.push({button: startBox, action: startTwoPlayers});

        const introLength = slideInFromSides(this, [
            [changelogBox, changelogBlurbTitle, changelogBlurb, openChangelogText],
            { objects: [onlineBox, onlineText, onlineStatus, onlineCount], ease: 'Cubic.easeOut', duration: 275 },
            { objects: [botBox, botText, modeArrowBox, modeArrow], ease: 'Cubic.easeOut', duration: 275 },
            { objects: [startBox, startText], ease: 'Cubic.easeOut', duration: 275 }
        ]);
        this.menuIntroUntil = this.time.now + introLength;
    }

    update() {
        currentControllers = getConnectedControllers(this);
        primaryController = currentControllers[0] ?? null;

        if (!primaryController) {
            return;
        }

        // Wait for the buttons to finish sliding in so the box lands on them.
        if (this.time.now < this.menuIntroUntil) return;

        if (!navBox) {
            navBox = createNavigationBox(this, {
                color: 0xffffff,
                lineWidth: 3,
                padding: 8,
                duration: 150,
                depth: 1000
            });

            if (layout.length > 0) {
                moveNavigationBox(
                    this,
                    navBox,
                    layout[selectedIndex].button
                );
            }
        }

        if (!layout.length) return;

        const input = getMenuGamepadInput(primaryController);

        const justPressed = key =>
            input[key] && !previousInput[key];

        let direction = 0;

        if (justPressed("up") || justPressed("left")) {
            direction = -1;
        } else if (justPressed("down") || justPressed("right")) {
            direction = 1;
        }

        if (direction !== 0) {
            selectedIndex = moveSelection(
                selectedIndex,
                direction,
                layout.length
            );

            moveNavigationBox(
                this,
                navBox,
                layout[selectedIndex].button
            );
        }

        if (justPressed("a")) {
            layout[selectedIndex].action();
        }

        previousInput = { ...input};
    }
}
