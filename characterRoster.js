// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

// Every playable character and its variants, in character-select order.
// Shared by the character select screen, the online lobby and the online server
// (which uses it to reject made-up characters), so add new variants here.
export const CHARACTER_ROSTER = [
    {
        key: 'swordman',
        name: 'SWORDMAN',
        variants: [
            {
                name: 'LONGSWORD',
                desc: 'Beware of the slashing sword.',
                abilities: 'SIDE SPECIAL: LUNGE \n\n Mediocre knockback on hit, however it has insane clutch potential. It\'s quicker now and passes straight through fighters. Press the other direction once mid-lunge to turn around and lunge back the other way. \n\nUP / DOWN SPECIAL: DOUBLE LUNGE \n\n Two quick lunges. The first goes diagonally up or down, and if it catches someone you carry them along on your sword. The second one goes straight left or right (hold either to pick), always hits whoever you\'re carrying and sends them flying. \n\nBLOCK: SWORD GUARD \n\n Block a melee hit and the attacker gets knocked back into hitstun, longer the closer your timing. Projectiles, GUNMAN shots and even SNOWY cannonballs get batted back at whoever sent them. Your shield is weaker than normal, but refills faster. \n\nNEUTRAL SPECIAL: SHEATHE \n\n Put your sword away with a light shove. Sheathed, you run faster. Your next attack is a QUICK DRAW: a huge slash with no windup that can\'t be blocked and hits way harder than your normal swings, and you stay rooted in place until it\'s done. You can still block while sheathed, but your shield drains twice as fast. Catch a hit and you QUICK DRAW right into them on top of SWORD GUARD\'s counter. Press neutral again to QUICK DRAW too. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#0080ff'
            },
            {
                name: 'DAGGER',
                desc: 'Wow, you can stab faster now isn\'t that cool.',
                abilities: 'SIDE SPECIAL: PLUNGE \n\n Dash forward in 5 quick stabs: four 5% hits and a 10% finisher that sends them flying, 30% in total. \n\nNEUTRAL SPECIAL: QUICKSTEP \n\n Vanish in a puff of smoke and reappear a short way off in any direction you hold. Hold up or down with left/right to go diagonally. If you passed through your opponent, you dart right back at them for 7.5%. \n\nUP / DOWN SPECIAL: DASH \n\n A quick, short dash diagonally up or down. The first person you run into gets shoved away for 20%. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#004b95'
            },
        ]
    },
    {
        key: 'axeman',
        name: 'AXEMAN',
        variants: [
            {
                name: 'LUMBERER',
                desc: 'Beware of the chopping axe.',
                abilities: 'ATTACK: CHOP AND CHASE \n\n A 2-hit combo. The first chop shoves them forward and you dash right after them, then the second hit is the finisher. \n\nSIDE SPECIAL: POWER SWING \n\n Deal a 34% KB medium knockback strike that leaves them CHOPPED for 2 seconds, only if it isn\'t blocked. \n\nUP / DOWN SPECIAL: POWER SWING \n\n Dash 45° up or down into the same swing. It launches them along that diagonal and still leaves them CHOPPED. \n\nCHOPPED \n\n They deal half damage and slow down to 35% speed on the ground and 75% in the air. \n\nNEUTRAL SPECIAL: THROW / RECALL \n\n Throw your axe! It hits for 7%, leaves them CHOPPED for half a second and sticks into whatever it lands on. After 1.5 seconds it RECALLs itself, hitting everyone in its way back for 5%. You can\'t swing until it\'s back in your hands. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#ff4444'
            },
            {
                name: 'CHAINSAW',
                desc: 'Whats better than brutally grinding down your opponent? Building.',
                abilities: 'ALT: BUILD MODE \n\n Switch between build and chainsaw mode. Gain wood by digging down. In build mode, attack places a plank where you aim for 15 wood: a wall right beside you, a ceiling or a floor, so you can box yourself in without moving. Standing on a floor plank or ramp you built, attack builds onto its end the way you walk instead. Press special while moving to place the aimed way. Double-tap jump to jump off the ground in build mode. Hold up or down together with left or right to place a diagonal plank right under your feet, a ramp going up or down the way you hold. Anyone can walk on it, landing from above. \n\nNEUTRAL SPECIAL: DIG AND BUILD \n\n On the ground, rev the chainsaw into the floor to dig up wood. In the air, drop a wooden plank right under your feet, so you land on it instantly, for 15 wood. \n\nSIDE SPECIAL: RAMPAGE \n\n Doubles your damage output for 1 second, and shoots your chainsaw out on a cord for extra reach before reeling it back in. If they block it, you bounce back and your saw shuts off. \n\nUP / DOWN SPECIAL: RAMPAGE \n\n Hold up to aim it upward: it grinds them for a moment without exploding, shaking them hard, then launches them mostly straight up. Hold down to TEAR DOWN: in the air you grind whoever is under you the same way, then slam them downward. On the ground you rip into the floor, hitting anyone right next to you.',
                color: '#ffae00'
            }
        ]
    },
    {
        key: 'fisherman',
        name: 'FISHERMAN',
        variants: [
            {
                name: 'ANGLER',
                desc: 'Using a fishing rod as a whip??',
                abilities: 'SIDE SPECIAL: GRAPPLE \n\n Throw your hook far for the chance to reel your opponent in. \n\nUP SPECIAL: GRAPPLE UP \n\n Cast the hook almost straight up. Catch a platform and it pulls you up to stand on it. Catch a fighter and you reel them down to you. \n\nDOWN SPECIAL: GRAPPLE DOWN \n\n Cast the hook below you and reel whoever it catches straight up to you for 15%. It never grabs platforms. \n\nNEUTRAL SPECIAL: FISH THROW \n\n Wind up and fling a fish! It flies a short way and smacks whoever it hits for 6%. You carry 5 fish on your back, and you get one back every 3 seconds. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#00318d'
            },
            {
                name: 'TRAPPER',
                desc: 'Why catch one fish when you can catch them all? Your third stab pins them to the floor.',
                abilities: 'CHARGED HARPOON DASH \n\n Charge your attack while holding a harpoon and you dash a long way forward instead, stabbing the first person you reach. \n\nHARPOONS \n\n You carry up to 5 harpoons, and get one back every 3 seconds. While you have one, landing a stab leaves the harpoon in them, shoves them forward and dashes you part of the way after them. Stab again to do it again, and your third hit knocks them away a set distance, and they can\'t act for up to a quarter second after. If they land before that, they\'re stuck for half a second instead. Each landed stab uses a harpoon, so 3 harpoons is 2 dashing stabs and a finisher. Out of harpoons, you fight with your fists. \n\nNEUTRAL SPECIAL: THROW HARPOON \n\n Throw a harpoon where you are aiming. It breaks through steel walls, or sticks in them if it can\'t. \n\nSIDE SPECIAL: THROW NET \n\n Stuns for 1.5 seconds, whether it lands on them or they walk into it on the ground. Blocking it pops the net up off you, and it keeps flying forward and lands past you without catching you. It stops at walls, crashing down if it hits one from the side or landing on top. It takes two hits to break the net. \n\nUP SPECIAL: SPEARFISH \n\n Shoot up at an angle toward where you face with a harpoon out. The first fighter in your path gets skewered (6%) and carried along, then hit with a flurry of 8 rapid stabs (10% total) and flung off the end (10%), with the harpoon left in them. \n\nDOWN SPECIAL: HARPOON DIVE \n\n Air only. Dive harpoon-first steeply down, leaning a little toward where you face. Run into a fighter, or land right next to one, and you hit them with a flurry of 8 rapid stabs (10% total), then launch them down along the dive (12%). If they\'re on the ground, they get launched up instead. \n\nSPEARFISH and HARPOON DIVE need a harpoon, and only use it up if they land. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#e0661b'
            }
        ]
    },
    {
        key: 'scytheman',
        name: 'SCYTHEMAN',
        variants: [
            {
                name: 'LANDSCAPER',
                desc: 'Built for my exact purpose, cutting them grass. Every hit you land knocks seeds out of them, and each cut of your grass makes you harder to launch until you lose a stock.',
                abilities: 'ATTACK: LONG HARVEST \n\n A 4-hit combo with a bigger scythe and longer reach, and every hit slashes. The catch: it swings slower and you move very slowly while swinging. \n\n{changed@2026-12-07}Every hit knocks 1 or 2 seeds out of them that grow grass where they land. You don\'t grow grass by walking anymore.{/changed} \n\n{new@2026-12-07}NEUTRAL SPECIAL: MALEVOLENT PLANTATION \n\n Hold it to charge for up to a second: your scythe swings back behind you, turns red and grows up to twice its size and reach. Let go to swing. Hit someone and you slam them into the ground and they bounce up, spurting 11 red seeds that grow MALEVOLENT GRASS, which slows anyone in it to half speed and hurts twice as much as normal grass. It hurts SCYTHEMAN too, but doesn\'t slow him, and anyone else who cuts it heals 3%. Miss and you just toss out 11 normal seeds.{/new} \n\nSIDE SPECIAL: GRUELING SLAM \n\n A giant scythe crash that pins them down. You get a little hop forward and up at the bottom of the swing, about a jump. \n\nUP SPECIAL: UP REAP \n\n Wind the scythe back, then reap over your head. Anyone above takes 15% and gets slammed down and pinned. It can\'t be blocked, and getting hit doesn\'t stop it. \n\nDOWN SPECIAL: WHIRL DROP \n\n Air only. Drop fast with the scythe spinning around you. Land on someone for 15% and pin them, then bounce off. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#686868'
            },
            {
                name: 'LAWNMOWER',
                desc: 'Mow them down. Push it, ride it or launch it, and cut grass to keep it running.',
                abilities: 'ATTACK: PLOW \n\n Push your mower into them and grind until it blows up. It only hits people right in front of the mower, about level with it. Then you only have a PULL CORD for 10 seconds, getting shorter with every grass you cut until it\'s half that at 150 cuts. \n\nALT: RIDE \n\n Hop on for a big speed boost. Getting hit while riding blows the mower up under you (8%), and it\'s back a second later. \n\nNEUTRAL SPECIAL: CLIPPINGS \n\n Spray the grass you cut back at them. Anyone hit is slowed way down and can\'t double jump for a moment. Hold it to keep spraying. \n\nSIDE SPECIAL: EJECT \n\n Launch the mower, faster and faster, until it explodes on whatever it hits. It speeds up even more through grass. {new@2026-12-07}\n\nSIDE SPECIAL WHILE RIDING: JOYRIDE \n\n Rev the engine in place while a ring closes in, then floor it forward, slowly pulling a wheelie up to 40 degrees. Ram someone for 14% and solid knockback, and you bounce way back still riding, stuck until you land and a moment after. It can\'t be blocked or deflected, and getting hit while you rev or ram doesn\'t stop it: you still take the damage, but not the knockback. Walls bounce you back too. Each ram that lands makes your next JOYRIDE 1.15x faster. The mower survives 2 rams that land, and the 3rd one blows it up under them for 29% and massive knockback, launching you hard in a spin too, stunned for 0.4 seconds longer than the spin, and using up the mower. Your rams show on the meter. Miss and the wheelie slams back down and you keep riding.{/new} \n\nUP SPECIAL: LAUNCH \n\n Tilt the mower up while the engine revs, then it blows up and you headbutt diagonally up for 18% and huge knockback, easing into a fall. Uses up the mower. {new@2026-12-07}While riding, you stay on the mower and ride it up the whole way instead, and it blows up when the hit lands or at the end.{/new} \n\nDOWN SPECIAL: CRASH RIDE \n\n Air only. Ride the mower down sideways like a skateboard. Land on someone to grind them, then it explodes for {changed@2026-12-07}35%{/changed} (uses up the mower). Hit the floor and you bounce back off it.',
                color: '#7d9474'
            }
        ]
    },
    {
        key: 'hammerman',
        name: 'HAMMERMAN',
        variants: [
            {
                name: 'MALLET',
                desc: 'EVERY hit is a knockback attack.',
                abilities: 'NEUTRAL SPECIAL: STEEL PLANK \n\n Put up a steel wall in front of you, up to 2 at a time. Your swings go right through your own walls. \n\nSIDE SPECIAL: SIPHONING REPAIR \n\n Let out a flurry of 3 strikes that siphon KB from your foe! Each strike heals you 3.75% KB, or 18.75% if it lands. \n\nUP / DOWN SPECIAL: TRIPLE DASH \n\n Three short dashes at 45° up or down, swinging the mallet at each stop: forward, backward, forward. The first swing that lands (6%) grabs them and drags them along in front of the mallet, so they take every swing after it, and the last one launches them along the dash (12%).',
                color: '#3da115'
            },
            {
                name: 'SLEDGEHAMMER',
                desc: 'Now its hammer is REALLY heavy, KILLER damage output, at the cost of speed and attack speed.',
                abilities: 'ATTACK: SWING \n\n A slow, heavy swing. Getting hit before it lands cancels it, so you can be stuffed out of it. Blocking it costs half a shield and only slides you back a little, so you can keep swinging. Run and hold attack to charge it: you pull the hammer back, and a full charge swings 1.5x faster for 50%, breaks shields and can\'t be interrupted: it lands even if you get hit during it. \n\nNEUTRAL SPECIAL: THICK STEEL PLANK \n\n One extra tough wall at a time. It blocks your swings too. Even when it breaks, it still stops the attack that broke it, and RECOIL BLAST can\'t pierce it. \n\nSIDE SPECIAL: QUICKSLAM \n\n A powerful slam attack that sends the opponent flying up, then you automatically leap after them and slam them right back down. \n\nUP SPECIAL: WHIRLWIND \n\n Spin the sledgehammer around you while shooting straight up, hitting three times. Anyone who touches the spin before the last hit gets caught and dragged up with you, and the third hit launches them sideways the way you face. \n\nDOWN SPECIAL: DOWN SLAM \n\n A quick downward slam that hits whoever is in front of or below you. Weaker than QUICKSLAM, but it hits harder the more KB they have. In the air it knocks them down; on the ground it pops them up.',
                color: '#a5a5a5'
            }
        ]
    },
    {
        key: 'rockman',
        name: 'ROCKMAN',
        variants: [
            {
                name: 'SLATE',
                desc: 'Start with extra resistance to attacks. The more damage you take the faster you get, but deal less damage.',
                abilities: 'SIDE SPECIAL: SLIDE \n\n Apply PLUNGED to your opponent, which makes the foe take {changed@2026-12-11}60% more knockback for the next hits within about 2.7 seconds{/changed}, only if it isn\'t blocked! \n\nUP / DOWN SPECIAL: PLUNGEDASH \n\n Dash diagonally up or down with your dagger out. Anyone it catches is PLUNGED too. \n\nNEUTRAL SPECIAL: BRACE \n\n On the ground, press it to turn to stone and lock in place. You heal 10% every second, but you\'re stuck for at least 1 second. After that, press it again or any other button to get out. Getting hit breaks the brace, but that hit only does 2/3 of its damage. \n\nIn the air it\'s ROCKFALL: drop straight down like a rock, invincible on the way down, hitting anyone under you for 4% and spiking them hard downward, harder the more KB they have. Anyone standing on the ground, or that you slam into it, gets shoved hard to the side instead of bouncing up, then land already braced. Hit someone and you bounce back up off them instead. The longer you fall before hitting someone, the harder they get launched, up to 1.5x after a long drop, but the crash hurts you too: up to 100% KB on yourself. \n\nWEATHERPROOF \n\n Being made of stone, weather and map hazards only do half as much to you: half the damage, half as long frozen in ice and half the attack weakness. They still slow you down as usual, and the SNOWY cannon and the JUNGLE flytraps hit you as hard as anyone. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
                color: '#ffffff'
            },
            {
                name: 'SAND',
                desc: 'Loose sand that slashes high and low.',
                abilities: '{new@2026-12-11}ATTACK: SAND SLASH \n\n A combo of sand slashes that reach unusually high and low. The first slash sweeps down and the second sweeps up. \n\nGLASS FIST \n\n The 3rd hit of your combo, and also your charged attack on the ground. While you charge, the sand heats up in your hand, and letting go picks the punch up right where the charge left it. A slash catches them and holds them in place while the sand hardens into a glass fist and punches. When the glass cracks they get launched hard, and the backlash hits you too: 5%, and you get launched just as high as them, but only pushed back a third as far and stunned half as long, plus a moment stunned after. Aimed up or down it launches just as hard. If it misses, the fist drops to the ground and shatters. You can\'t attack again until it\'s done. \n\nSIDE SPECIAL: DUST DEVIL TOSS \n\n You spin up a tall dust devil, ride it for a moment, then hop out the back and let it roll forward. Anyone it touches gets swept up and carried along, taking small hits the whole way. As it fades it lets them go with a light push, right where you can follow up with a slash or a GLASS FIST. Anyone it catches in the air can air dodge out, but that uses up their air dodge. If it catches them on the ground, they\'re stuck for the whole ride. Only one at a time, and it stops at walls. \n\nUP SPECIAL: DUST-TOP DEVIL \n\n You flatten into a spinning top of sandstone and whirl in place, rising just a little. Anyone you touch gets caught in the spin and takes a flurry of small hits, then the last hit flings them away. It always launches the same distance no matter their damage. Everyone it hits is slowed for 2.5 seconds. \n\nDOWN SPECIAL: SINKHOLE \n\n Crash straight down. You squash flat when you hit the ground, then spring back up into shape. Anyone right where you land takes 4% and gets popped up a little, and the ground around where you crashed turns into a wide sinkhole for 6 seconds. Anyone standing in it sinks in a little and moves at less than half speed, and stays slowed for a moment after they climb out. Only one sinkhole at a time. \n\nNEUTRAL SPECIAL: SANDBAG \n\n Pull a sandbag out from behind you and throw it ahead. If it hits someone it knocks them back, then drops to the ground. Where it lands it becomes a short wall that never runs out of time, but it\'s flimsy: it tears open as it takes hits, and when it\'s out of sand it fades away. Your own hits only chip at your sandbags, so it takes 2 to break one, but a fully charged attack or the GLASS FIST at the end of your combo smashes them. You can have 2 out at once, and throwing a 3rd crumbles your oldest. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit combo twice as fast as your ground combo: a slash up that freezes you both in place, then a slash down that knocks them away. Forward swings ahead, back sweeps behind you and hits hardest, up pops them upward, and down is your spike. Every slash that knocks someone back, including your aerials, pushes and spike, is packed into harder, lighter sandstone. \n\nWEATHER \n\n In the DESERT heat ray you get the same boost as SLATE, and your slashes turn to glass. In the JUNGLE rain your slashes go dark and soggy like wet sand.{/new}',
                color: '#d8b27a'
            }
        ]

    },
    {
        key: 'crowbarman',
        name: 'CROWBARMAN',
        variants: [{
            name: 'HOOKER',
            desc: 'Not for cutting weeds bro.',
            abilities: 'SIDE SPECIAL: GRAB \n\n Grab your opponent and hold them in place for 3 seconds. Press attack again to fling them away. Has a stupidly long range. \n\nUP / DOWN SPECIAL: GRAB \n\n Grab someone above or below you instead. Grabbed from above, the fling slams them down. Grabbed from below, it flings them up. {changed@2026-12-07}The fling swings them around you in a vertical circle twice, quicker, with a pause right before the throw.{/changed} \n\nNEUTRAL SPECIAL: CROWBAR VAULT \n\n On the ground, plant a crowbar and vault way up into the air. You can vault again once it spins back to you. In the air, throw it diagonally down instead. If it hits someone it impales them and drives them straight down, pinning them where they land and stunning them for 1 second. You have no weapon until the crowbar comes back to you after the stun. \n\nAERIALS \n\n In the air, attack with a direction. No direction is a quick 2-hit jab twice as fast as your ground combo: the first hit freezes you both in place and the second knocks them away, and it points your weapon right at them. Forward swings ahead, back sweeps your weapon from in front of you over your head to behind you and hits hardest, up pops them upward, and down is your spike. Land while a swing is still out and you get a short landing lag. \n\nUPPERCUT \n\n Aim up on the finishing hit of your combo to swing your weapon up and around you. They tumble up in a curve and land close by, going higher and further the more KB they have, and stay stunned for a full second.',
            color: '#68b96b'
        },
        {
            name: 'DEMOLITIONIST',
            desc: 'Measure twice, punch once.',
            abilities: 'ATTACK: TAPE PUNCH \n\n No combo, just one big punch with the fist on the end of your tape measure. It reaches 250px and hits the first person in its way, but each punch takes a full second to wind back in. Charge it to reach 70% further. Punches launch harder the more KB they have, and your arm shakes from the kick when the tape snaps back. Your tilts are quick fixed-length pokes. \n\nANCHORED \n\n With the crowbar on your back you\'re slow and jump low, but your punches have no recoil. Without it, every punch pushes you back. \n\nSIDE SPECIAL: CROWBAR SLAM \n\n Charge forward fast (no turning around!) into an overhead slam that SMACKS DOWN whoever it hits. You\'re slowed for a moment after it lands. You can keep punching while it winds up. If your crowbar is planted, this calls it back instead. \n\nUP SPECIAL: POGO SLAM \n\n Shoot the tape measure into the ground to bounce up, then bring the crowbar down left or right, spiking whoever it hits downward (20%). \n\nDOWN SPECIAL: SLAM DROP \n\n Air only. Fall fast with the crowbar raised and SMACK DOWN whoever you land next to. If your crowbar is planted, any special direction calls it back instead. \n\nNEUTRAL SPECIAL: PLANT \n\n Plant your crowbar in the ground, or pick it back up. Punch it with your tape to ZIP straight to it. \n\nSUPER PRY \n\n Plant it at a bottom corner of a platform and downslam onto it 3 times to rip the platform out and drop it on your foe! You can downslam way sooner after jumping than anyone else.',
            color: '#a0522d'
        }]
    },
    {
        key: 'gunman',
        name: 'GUNMAN',
        variants: [{
            name: 'CRAZER',
            desc: 'Modern conflicts need modern solutions, just use a gun!',
            abilities: 'ATTACK: SHOOT \n\n Every 5th shot in a row explodes, followed by a long reload. Charge it to fire a burst of up to 5 shots, and every shot in the burst explodes, followed by the same long reload. {changed@2026-12-07}You have no light attacks, so tapping a direction then attacking always charges it, even standing still.{/changed} \n\nNEUTRAL SPECIAL: SHOTGUN \n\n A close-range blast in a cone that hits everyone in front of you and kicks you back a little. 2 shells, then a quick reload. \n\n{changed@2026-12-07}SIDE SPECIAL: TRICKSHOT \n\n Charge the gun pointing the way you pressed, then whip it around and fire one huge beam straight behind you, turning to face it. The shot doesn\'t send you flying anymore, but you move at half speed for half a second after it. While it charges you move 1.5x faster, and you can air dodge out of it with a dodge that lasts 1.5x longer.{/changed} Anyone caught in the beam gets blasted away. The beam pierces walls and fighters, getting weaker with each one it goes through, but a SLEDGEHAMMER wall stops it. {changed@2026-12-07}Up charges pointing up and shoots straight down, down charges pointing down and shoots straight up.{/changed} \n\n The gun only lasts 10 blasts. Push it once more and it blows up in your hands, and you switch to MINI for the rest of the match: a minigun that sprays any direction and pins down whoever it hits.',
            color: '#e2c542'
        }]
    }
];

export function findCharacter(key) {
    return CHARACTER_ROSTER.find(character => character.key === key) ?? null;
}

export function isValidSelection(key, variant) {
    return Boolean(findCharacter(key)?.variants.some(option => option.name === variant));
}
