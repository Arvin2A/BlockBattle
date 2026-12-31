# Changelog

## 2026-12-31

### Added
- HAWK GRAB, a midair SMACK DOWN. Press down in the air with someone very close (60px ahead, 30px behind, 40px above your middle or 40px below your feet) to grab them. You keep your full movement and double jump while holding, but can't attack, block or use abilities. After 1.5 seconds, or when you press attack or down, they're thrown straight down until they hit the ground (3% and the usual small SMACK DOWN bounce) or the blast zone (you get the KO). Getting within 50px of the ground while holding turns it into a normal SMACK DOWN. Getting hit makes you let go. It goes through block and shares SMACK DOWN's 100ms windup and 1.5 second cooldown. With nobody in range, down works like before. CPUs don't use it.

### Changed
- Once a basic combo hit lands, the rest of that combo's swings (finisher and UPPERCUT included) reach that fighter from any distance until the combo resets, like hits after a perfect block. You still have to swing toward them, and blocking, invincibility, walls and platforms still stop the hit. Air attacks, downward attacks and abilities use their normal range.
- LONGSWORD's QUICK DRAW can be perfect blocked: block raised within 200ms of the slash landing costs no shield and stuns him (it lands 70ms after he draws). Raised any earlier, the slash still goes straight through. Another LONGSWORD's SWORD GUARD only counters it with a perfect block.
- SMACK DOWN on the ground grabs people up to 40px below your feet (was about 31px).
- GUNMAN's charged burst locks on when its first shot lands. He turns the gun toward that fighter for every shot after it (up to 5 in a full burst), and the beam goes straight to them. Walls and platforms still stop the shots. Each shot launches the same way as the first. If the first shot misses or gets blocked, the rest fire straight like before.
- Every shot after the first in GUNMAN's charged burst does 5% (was 10%), so a full burst does 30%.

## 2026-12-30

### Added
- Stars circle over an attacker's head while they're stunned by a perfect block. They last as long as the stun and stop early if the attacker gets hit.

### Changed
- The phone thumbstick's base follows your thumb when it slides past the edge (up to 110px each way), and goes back when you let go. Switching from left to right takes a shorter drag.
- The thumbstick's directions are more even: straight up and down are 55 degrees each (were about 41), left and right 53 (were about 67), and diagonals are still 36.
- Every fighter's hits cost 1.3x more shield when blocked, grinding hits included. Moves that already break a full shield in one hit (like SLEDGEHAMMER's big swing) cost the same, so their shield break stun isn't longer. SNOWY's cannonballs cost the same.
- LONGSWORD's shield is the same as everyone else's. Holding block and blocking hits cost him 1.5x more shield before, and it refilled 1.5x faster (now 0.167 per second, was 0.25).
- Perfect blocks (block raised within 200ms of the hit) cost no shield, projectiles and shield-breaking hits included. Holding block still drains it. LONGSWORD still counters regular melee hits however long he's held block, but it's only free within the same 200ms.
- Moves with a timed windup that couldn't be perfect blocked now can be, if block is raised within 85ms of the hit: LONGSWORD's LUNGE and DOUBLE LUNGE, DEMOLITIONIST's slams, LANDSCAPER's UP REAP and LAWNMOWER's ram (free to block, but he still isn't stunned). Raised any earlier, they work like before: late block and 1.5x shield. HOOKER's fling, TRAPPER's net, PLOW's blocked explosion, GLASS FIST and the dust devil toss still can't be perfect blocked.
- GUNMAN's explosion shot has no knockback cap anymore. Its sideways knockback was already uncapped, but the lift on a sideways shot stopped at 500. Charged bursts keep their own 400 cap.
- UPPERCUT's hitbox stretches 100px further down, so it lands on anyone in front of you or a bit below you instead of only up and ahead. CPUs know about the bigger hitbox. GUNMAN's upward GUN SMACK is unchanged.
- After landing an UPPERCUT, a combo started within 400ms of recovering from it can't end in another one. Aiming up on its last hit does the normal forward finisher.
- LONGSWORD's QUICK DRAW goes through block completely: no late block, perfect block or counter. SHEATHE's light shove can still be blocked.
- HOOKER's grab goes through block, and its windup is 300ms (was 200ms), for side, up and down.
- QUICKSLAM's second slam goes through block.
- Blocking QUICKSLAM's first slam squashes you flat again: you're knocked out of your block and take the smack down effect (3%), bounced 100px further than a normal SMACK DOWN so SLEDGEHAMMER can't catch you with a swing, with no follow-up slam. It costs no shield, so it can't break it. LONGSWORD's SWORD GUARD still stops it and shoves SLEDGEHAMMER away.

## 2026-12-29

### Changed
- GUNMAN's early explosion shot: base knockback goes up to 1.2x at 1 shot (was 1.3x), and it adds up to 1000ms of reload (was 2000ms): 1000 / 750 / 500 / 250 / 0 for 1 to 5 shots. The reload sound slows down to match the longer reload.
- GUNMAN's regular shots and MINI bullets are the same orange as his charged shots (were yellow).
- Turning around during HOOKER's side GRAB spin moves the target to the side he's facing before the fling. Before, only the launch direction flipped, so they bounced off him and went back the first way.
- HOOKER's grab windup is always 200ms, for side, up and down (was 500ms, or 200ms only within 600ms of blocking a hit). The attack lock after a grab still runs 600ms past the windup.
- Moves that ignored block can be blocked, but never perfect blocked. However late block was raised, a melee one is treated as a late block (the attacker is pushed away with 400ms hitstun, no freeze, and LONGSWORD's block can't counter it), and all of them cost 1.5x shield. This covers LONGSWORD's LUNGE, DOUBLE LUNGE and QUICK DRAW, DEMOLITIONIST's slams, LANDSCAPER's UP REAP, LAWNMOWER's ram (he bounces back like he normally does instead of being stunned) and his blocked PLOW explosion, both QUICKSLAM hits, HOOKER's grab and fling, TRAPPER's net, and SAND's GLASS FIST and dust devil toss. SMACK DOWN is the only move that still goes through block.
- Shields refill 1.5x slower for everyone: 0.167 per second (was 0.25), and 0.25 for LONGSWORD (was 0.375).

### Removed
- Blocking QUICKSLAM no longer drops the block and squashes the blocker.
- HOOKER's custom SMACK DOWN (the straight-up bounce and the bat). He does the normal one like everyone else.

## 2026-12-28

### Changed
- GUNMAN's explosion shot is reworked. It comes after 5 landed shots in a row (was 4), and letting go of attack after landing 1 to 5 shots fires it right after the current shot. Letting go early raises its base knockback, from 1x at 5 shots up to 1.3x at 1 shot, and adds up to 2000ms of reload on top of the normal 2550ms (2000 / 1500 / 1000 / 500 / 0 for 1 to 5 shots). Its knockback grows with KB at the normal rate (sideways growth was half), and shots aimed up or down are no longer capped at 400. A miss or a blocked shot still resets the count, and getting hit, blocking or using an ability after letting go cancels the explosion. Charged bursts are unchanged. CPU GUNMAN always goes for the full 5 shots.
- GUNMAN can't be hit for the first 120ms of GUN SMACK.
- Late blocks (held longer than 200ms) put the attacker in 400ms hitstun (was 250ms) and always push at least 400 sideways and 150 up. Before, a blocked regular swing only slid them 75 sideways.
- Blocking a hit makes the blocker invincible for 80ms, starting after any hit freeze. Grinding hits and hits that break the shield don't give it.
- LONGSWORD's DOUBLE LUNGE winds up for 500ms (was 1000ms) and does 4.5% + 6.75% (was 10.8% + 16.2%), half of the side LUNGE in total. Knockback is unchanged.

### Fixed
- GUNMAN's shots ended any hitstun the target was already in. They only extend it now.

## 2026-12-22

### Changed
- Blocking is timing-based. A melee hit blocked within 200ms of raising block freezes the attacker for 800ms down to 500ms, going down evenly the longer block was held (was 800ms halving every 255ms, down to 125ms). If block was held longer than 200ms, there's no stun: the attacker is pushed away with 3/4 of the knockback the hit would have given the blocker, capped at 1000 sideways / 500 up and always at least a little upward, with 250ms hitstun. Hits with no knockback, ranged hits, armored hits and grinding hits always stun as before. LONGSWORD's block is unchanged.
- DAGGER's QUICKSTEP vanishes for 120ms (was 180ms), and he can only use it twice in the air before landing. QUICKSTEPs started on the ground don't count.
- SMACK DOWN's grab windup is 100ms (was 220ms), with the arm animation sped up to match. The window to cancel it into a light attack is 65ms (was 150ms).

## 2026-12-21

### Changed
- CPU GUNMAN heads for the ground after 900ms in the air instead of shooting and jumping to stay up. For 2 seconds after landing, if his target is in the air above him, he backs off to about 260px, faces them and waits instead of jumping up at them.

## 2026-12-20

### Added
- LANDSCAPER shoots the grass he cuts (LAWNMOWER doesn't). Each cut leaves a clipping where the grass was; 500ms after his last cut they fly at the enemy nearest to him at 1500 speed, 20ms apart, homing for up to 2 seconds. Each does 1%, 100/100 knockback with no growth, and 200ms hitstun plus 20ms per clipping that already landed. They can be blocked (no shield cost), and don't replace the launch, hold or longer stun of a hit the target is still caught in.

### Changed
- DEMOLITIONIST's planted crowbar is an unbreakable wall (14px wide, 87px tall) for every other fighter, teammates included. It blocks movement, melee and shots, stops POWER SHOT's beam, clangs when hit, and launched fighters bounce off it. He walks and hits through it, and ZIP still works. It's gone when the crowbar is picked up, called back or flung by SUPER PRY, or when he's out of the match. CPUs jump over it instead of trying to break it.
- LAWNMOWER's CLIPPINGS are a push instead of a slow. No hitstun (was 120ms), no slow and no double jump lock (was 1200ms). Each clipping does 1% (was 0.4%), and every 2nd one that lands adds 200 sideways / 100 up to the target's speed, up to 500 / 250, with 200ms where they can't steer but can still attack and jump. After the 380ms straight flight they curve down for up to a second and can still hit. Targets stunned by another hit only take the damage. Storage is 80 (was 45).
- CPU LAWNMOWER only sprays CLIPPINGS when the push would send you off the stage (no floor within 300px behind you), or when you're mid-attack within 170px. It holds off while you block, and stops mid-spray once neither is true. Before, it sprayed at anyone 120-380px away.
- Melee hits ignore range against a fighter you put in block stun (from a normal block or LONGSWORD's counter), until that stun's original end time. Only the blocker gets this. The swing has to point toward the target horizontally, or mostly up or down. Walls, platforms, invincibility and teammates still stop the hit. Projectiles and dust devils keep their normal range, and so do SMACK DOWN's grab and the few abilities that only hit on contact through their own checks (like the ridden mower's ram and DAGGER's DIVE STAB landing).
- SLATE's ground SLIDE skewers instead of shoving. The dagger stab (no longer launching 1.3x harder sideways) now does 7% with no knockback and no damage scaling from side ability power, 300ms hitstun with no growth, and pins the target 80px in front of ROCKMAN with gravity off for the rest of the blade-out frames (15-32), refreshing 150ms of hitstun each frame. The skewer can land from frame 12 of the slide animation, 3 frames before the blade's normal hit frames. When the blade starts coming back in (frame 33), the target is released with the regular SLIDE stab (7.5% at side ability power, its normal launch) and then PLUNGED. If ROCKMAN gets hit first, the target is just dropped. ROCKMAN is crash-immune for the whole ground slide (he used to crash into anyone he ran into at slide speed, which stunned him before the stab could land), and the skewered target is crash-immune while carried. A blocked skewer still stops the slide and knocks ROCKMAN back. The air SLIDE is unchanged.
- LONGSWORD's side LUNGE: the windup is 1000ms (was 650ms) and still hittable, he's invincible from takeoff until 150ms after the 333ms dash ends, his attacks are locked until 200ms after it ends, and the lunge hit is unblockable.
- LONGSWORD's UP / DOWN DOUBLE LUNGE: same 1000ms windup as the side LUNGE (was 650ms), and both of its hits are unblockable (their shield cost is gone).
- Hit freeze in matches with 3+ fighters is local: only the attacker and victim freeze (body stops moving, their sprite and weapon animations and tweens pause, hitstun and launch arcs are extended by the frozen time), and the attacker's running moves and thrown objects that already pause during a freeze (WHIRLWIND, DUST DEVIL, sinkholes, QUICKSTEP, crowbar spike, thrown fish and axe, mower) pause with their owner. Physics, animations and the camera keep going for everyone else, and the camera no longer zooms on a hit in those matches. 1v1 matches freeze the whole scene as before.
- LANDSCAPER's seeds fly in random arcs: each one's sideways speed is off by up to 60 either way, and it launches up at 300 to 480 (was always 380). Applies to the normal seeds, the red ones and the seeds knocked out by hits.

### Fixed
- LANDSCAPER's seeds sometimes vanished on landing without growing grass. Fast-falling seeds got pushed 11-13px below the thin map platforms, too deep for the grass check to find the platform. Seeds now grow on the surface of whichever platform they touched.

## 2026-12-19

### Changed
- Specials are renamed to abilities everywhere: NEUTRAL, SIDE, UP and DOWN ABILITY in fighter info, the in-game prompt, the settings keybind label (SPEC is now ABIL) and all the code (`special` input button, `isUsingSideAbility`, `variantNeutralAbilities`, etc.). How they play is unchanged. The online protocol version is bumped to 30.
- Tilts are renamed to light attacks in fighter info and the code (`handleUpLightAttack`, `lightAttack`, `UP_LIGHT_ATTACK_RANGE`, DEMOLITIONIST's `LIGHT_ATTACK` tape, etc.). "Tilt" meaning a rotation (mower lean, crowbar notch, SLATE rocking, hit pose) and the `*atktilt` sprite keys are unchanged. How they play is unchanged.
- Phone THUMBSTICK layout: the stick handles up and down again (pushed past 55% of its radius vertically, left/right still past 35%), and the separate up and down buttons are removed, both against the CPU and online. BLOCK moves to where the down button was (right side, left of A), and ALT moves to where the up button was.

## 2026-12-17

### Added
- DAGGER's new up special, RISING FLURRY (replaces the diagonal DASH). He rises for 360ms (850 up, easing to half by the end, drifting 120 forward) with gravity off, stabbing 4 times (at 40ms, then every 70ms) in a 110-range, 130-wide box above him. The first 3 stabs do 3% with 250ms hitstun and carry whoever they hit along with him; the 4th does 7% and launches up-forward (250 sideways, 850 up, both growing with KB and damage scale), which KOs off the top at around 220% KB. Once per jump: it comes back when he lands.
- DAGGER's new down special, DIVE STAB (replaces the diagonal DASH). After a 90ms pause in the air (or a 450 hop and 140ms on the ground) he dives at 55° below horizontal toward where he faces at 1300 speed for up to 450ms. An airborne fighter in his path (hit with ROCKFALL's box: 75 wide, 120 tall from the top of his body, 60 range, stopped by platforms) gets spiked for 9% (150 sideways, 900 down, both growing with KB) and he bounces back up and away. Landing pops up fighters within 110px sideways and 60px of his feet for 6% (fixed 150 sideways, 700 up, 600ms hitstun). Landing without hitting anyone gives 220ms of landing lag.
- GUNMAN's new neutral special, GUN SMACK (replaces the never-shipped RICOCHET). The pistol flips upside down and swings around GUNMAN's center from 65° to -25° (40ms hold at the top, then a 120ms swing that speeds up, cubic ease-in), holds at -25° for 80ms, then eases back to his normal hold over 80ms and turns right side up at the end. The swing is drawn from its own 11-frame sprite sheet (gunsmack.png, with a gold copy for gold skins), rotated with RotSprite so the pistol keeps its shape at every angle. Once it passes 45° it hits with the same box as a normal attack (100 range), once per target. The sideways smack uses SMACK DOWN's hit (3% damage, 980ms hitstun, no stun growth, 60ms hit freeze), knocks them forward at a fixed 700 sideways and 350 up (no KB growth or damage scaling) and squashes them to half height. Landing ends the hitstun early, stops them dead and unsquashes them (easing back over 250ms), and a 500ms STUN follows the hitstun, starting at the landing if they land first. If the hitstun runs out in the air, the STUN starts then and the squash still waits for the landing (3 seconds at most). Aimed up (tap up, then special; holding up is still POWER SHOT), the whole swing turns 90° to smack over his head, the hitbox points straight up, and it hits like the normal uppercut (7% damage, 1000ms tumble) with an arc 150px higher, and the arc doesn't grow with KB. On the way back the gun slides into whichever hold he's in. 450ms cooldown after the swing. It can't be used during MINI or a POWER SHOT, and getting hit cancels it. CPU GUNMAN uses the sideways smack when you're within 80px on every difficulty.

### Changed
- TRAPPER's SPEARFISH no longer flings at the end. After the 8-stab flurry FISHERMAN squashes into a 5px-thick streak (1.4x long, tilted 60° toward where he faces, drawn on the sprite only) and zooms 400px down-forward in 120ms (stopping early on the floor or a wall) while the target is held in place, then reforms over 90ms. The final slash then hits for 10% with an uppercut (uppercut arc, no knockback) whose hitstun and tumble last 1500ms, 1.5x a normal uppercut's 1000ms. Like GUN SMACK, landing ends the hitstun early and stops them dead, and a 500ms STUN follows the hitstun, starting at the landing if they land first (watched for 3 seconds at most). The harpoon is still left in them.
- The slash effect (slasheffect.png) is only its white core now, recolored pure white, with the red removed.
- RISING FLURRY's slash effects alternate between small (1.1x) and big (1.9x) on each stab, with a bigger one (2.4x) on the last stab, each at a random rotation like SPEARFISH's.
- SLATE's SLIDE started on the ground has a windup: ROCKMAN squashes flat instantly (same amount as a SMACK DOWN victim) and stays flat the whole windup. After 80ms he rocks on his bottom corners while flat, tipping 15° back first, keeping 60% of the tilt and taking 20% less time each rock (180ms for the first, parabolic tip-and-return), until the next rock would be under 1°, then sits flat and accelerates over 90ms to 2x the mid-air SLIDE speed in the slide direction, and the slide itself (dagger animation and stab timing included) runs twice as fast so it covers about the same distance, and its stab launches 1.3x harder sideways (390 instead of 300), unsquashing back to full height over the first 400ms of the slide. About 745ms of windup, invincible and uninterruptible, can't move or jump. The rocking is drawn on the sprite only (rotation around the touching bottom corner), so the hitbox doesn't move, and the dagger arm follows the squashed body. SLIDE in the air is unchanged.
- SLATE's SLIDE only has its dagger-stab hit (the one that gives PLUNGED). The early push hit while the dagger comes out (3.5%, 900ms hitstun, 600/500 launch) is removed.
- GUNMAN's shot beam is 3px thick (was 2px), for both how it looks and what it hits.

- CPU DAGGER uses RISING FLURRY when you're above it (within 110px sideways, 50-260px up) and to recover (about 210px of rise), and DIVE STAB from the air when you're below it along the dive's angle.
- CPU GUNMAN uses GUN SMACK as a counter instead of whenever you're close: right after blocking a hit, when you whiff, or while you're mid-swing within 100px. NORMAL takes 35% of those openings with a 280ms reaction, HARD 70% with 120ms, VERY HARD every one instantly, and EASY doesn't counter. When the smack lands it follows up with a POWER SHOT (350/250/180ms later by difficulty).
- CPU GUNMAN's POWER SHOT: it now also shoots up and down when you're within 200px sideways and 80-650px above or below, and shoots sideways when you're within 90px of its height. While charging it lines up with where you'll be when it fires (your speed times the time left, plus 15% and 12px of overshoot): it walks under or over you for up/down shots and jumps to match your height for side shots. Each shot gets a random aim error by difficulty (up to 110px on EASY, 70 NORMAL, 35 HARD, 10 VERY HARD), so lower difficulties miss like a player would.
- CPU SLATE only starts a SLIDE on the ground when you're 250-1000px away and there's floor under the whole 1250px the grounded slide covers, so it doesn't rocket itself off the stage. SLIDE in the air works like before.

### Fixed
- SLEDGEHAMMER could get stuck unable to attack for the rest of the match. Getting hit during a whiff recovery (most often after a missed down special) ended it early but left its timers running, and if he whiffed again soon after, those old timers cancelled the new whiff halfway and left him marked as mid-attack. Each whiff recovery now only ends itself.
- GUNMAN's shots and POWER SHOTs fired from under a pass-through platform go through it instead of stopping at its underside. Shooting down onto one still stops at it.

## 2026-12-16

### Added
- Spectating for every online match: live matches are listed in BROWSE LOBBIES (now "LOBBIES AND MATCHES") with a WATCH button and viewer count. Caps: 2 viewers for a 1v1, 1 for 3-4 player matches, 6 for tournaments. Online protocol bumped to 29. Tournament matches now count as 3 of the server's match slots (was 2).
- Password resets (`admin.sh reset-password`) no longer sign devices out. Signed-in devices learn about the reset on their next sync or check and get the change-password screen on the main menu, with no old password needed while the reset is pending. The temporary password still works for logging in on new devices.
- Stale moves: every fighter keeps a list of their last 9 landed moves. Each earlier copy of the move being landed takes 5% off its damage and knockback (down to 60%). Hits of the same move within 500ms of each other count as one use, so multi-hit moves and quick strings don't stale themselves. A move is told apart by its attack animation, whether it's a special or ranged, and its base damage (combat/staleMoves.js).

### Changed
- GUNMAN's only variant is renamed CRAZER → CHARGER. Old saves carry over: BOT MASTER wins on `gunman:CRAZER` / `gunman:GRUNT` count as `gunman:CHARGER`, and bridge speed records move to `GUNMAN CHARGER`.
- MINI stops at once when the match ends or GUNMAN is eliminated, with no explosion.
- MINI is a 10-second phase instead of lasting the rest of the match. After the 10th POWER SHOT fires (its charge flashes red with the alarm), the pistol shrinks away, GUNMAN says "screw it", and the MINI fires every 35ms for 10 seconds in whatever direction he aims, turnable mid-spray. Each bullet does 0.7%. Every 5th hit pushes for a fixed 250 along the shot and 75 to the side/up, with 350ms hitstun; the other hits do damage only, no stun and no push. GUNMAN no longer slows his fall while firing, and it no longer has a self-damage jam. Getting hit or frozen pauses it, and it resumes 150ms after the stun ends. The pistol, POWER SHOT and GUN SMACK are locked while it's out. The MINI turns gradually red, explodes at the end (visual only), and he gets the pistol back with all 10 POWER SHOTs. The meter shows MINI and a countdown. CPU GUNMAN aims it at you, and NORMAL+ CPUs still run from it.
- GUNMAN's TRICKSHOT is POWER SHOT now: it charges and fires the way you pressed, with no whip-around to shoot behind him and no turning. Up shoots up and down shoots down (they were flipped). The upward shot keeps the 0.65x knockback and the downward shot keeps 1x, so the move is the same strength in each direction as before. The charge speed boost, air dodge out of the charge and the half-speed slowdown after the shot are unchanged. CPU GUNMAN aims it at the target instead of away.
- SWORDMAN's push attacks add to his combo count instead of resetting it.
- QUICKSLAM's first slam is active from the 4th to the 6th frame of its swing (it hit instantly when the dash ended) and hits the first fighter that touches it in that window; it only counts as a miss if nothing connects by the end.
- HARD CPUs finish combos with an uppercut too. All CPUs finish a basic combo once started. CPUs recover with their fighter's up or side special after the double jump (and only air dodge when that's not an option); EASY, NORMAL and HARD sometimes forget it, misjudge it or hesitate. Lower difficulties also hesitate, misinput, block and deflect a bit less reliably.
- SLEDGEHAMMER's THICK STEEL PLANK blocks his own attacks again (it had been letting them through since 2026-11-20). QUICKSLAM breaks his own wall instantly if it's in front of him within the slam's reach.
- A blocked QUICKSLAM isn't fully stopped anymore: the blocker is knocked out of their block and gets the smack down effect instead (3%, squashed flat and bounced along the smack down arc, 980ms stun), with no follow-up. LONGSWORD's SWORD GUARD still stops it completely.
- SLATE's ROCKFALL self-damage: slamming someone costs up to 15% KB (scaled by drop height, was up to 100%). Each slam after that before he touches the ground adds another 15% to the cap (30%, 45%...), and ROCKFALLING into the ground after slamming someone costs a flat 50%. Touching the ground any other way resets the stack.
- SLATE's SLIDE: if it's blocked, the slide ends and he's knocked back and up (450 back, 250 up, about 300px total) instead of being stuck in block stun.
- LONGSWORD can't attack or block during the lunge windup. Pressing attack no longer cancels the lunge, and blocking doesn't either.
- SMACK DOWN's reach is a rectangle now (45px behind, 100px in front, 100px up) and reaches 50px further down.
- VERY HARD CPU: blocks 90% of the time, backs away from a SLEDGEHAMMER swing up to 150px outside its reach, builds combos with basic attacks up close and finishes them with an uppercut (aims up on the last hit at any KB, replacing the old aim-up-past-160%-KB rule; SAND skips it), and jumps off stage after a knocked-off foe to spike them or use its down special (it gives up if it gets too deep or the foe gets back to the stage).
- All CPUs finish a basic combo once they start it: no specials, smack downs or other moves until the combo ends or times out. If the target drifts out of reach they walk back in, and they wait to land instead of turning a combo hit into an aerial.

### Removed
- GUNMAN's SHOTGUN neutral special, with its sprite (shotgunfire) and sounds (shotgun, gunspecialend) no longer loaded.

### Fixed
- The online menu's status line counts matches going ("1 match going"), not players.
- SLEDGEHAMMER could get stuck in his miss stun forever if the slam animation was stopped early; the recovery now always ends right after the stun.
- A fighter who started a leaning attack while still rotated from a tumble stayed tilted until the next hit.
- The desktop app could crash ("Aw, Snap") after being in the background during an online match, from a pile-up of queued frames. The client now drops the backlog past 240 frames and asks the server for a full frame (new `fullFrame` message, protocol 28).

## 2026-12-15

### Added
- Lobby chat: a public quick-chat mini-screen in the online menu (CHAT button with a new chat icon on the home, quick 1v1 and lobby screens). Messages are picked from five tabs (GENERAL, LOBBY, QUEUE, INVITE, REPLY), and some name a player or an open public lobby; lobby messages get a JOIN button. Your own messages show on the right, everyone else's on the left with their account name (or name and #tag for guests). It scrolls with the mouse wheel or the arrows, and players can be muted (saved in the browser). The server keeps the last 50 messages in memory and limits each player to one message per 2 seconds, 4 per 15 seconds, one mention per 7 seconds, including naming the same player again (REPLY messages skip this). You get at most one ping from the same player every 20 seconds; their messages still show and stay highlighted.
- Chat pings: when someone names you, a bell (new notification icon) with a count appears in the top-left corner of the online menu on any screen, with a ping sound at most every 5 seconds. Clicking it opens the chat. Mentions are highlighted in the chat. Online protocol bumped to 28.
- Account password resets: the owner can give an account a temporary password (`admin.sh reset-password`), which signs it out on every device. Logging in with it asks you to pick a new password. The login screen now says to ask the owner if you forget your password.

### Changed
- SLEDGEHAMMER whiff punish: missing QUICKSLAM's first slam stuns him for 1.5 seconds, a missed spike for 0.7 seconds and DOWN SLAM always leaves him stuck for 1.5 seconds. He holds the slam's last frame, then plays it backwards to lift the hammer back up as the stun ends. He's pinned in place during it (no sliding, can't be shoved), but a real hit still knocks him out of it.
- SLEDGEHAMMER can't start an attack, tilt, charge, special or smack down while another attack or special is still going.
- QUICKSLAM's follow-up slam always lands on whoever the first slam hit and can't be blocked (it used to miss foes launched out of its reach at high KB). It stuns for a flat 624ms (was 400ms x1.3, reduced by the target's knockback resistance).
- HOOKER's smack down bounce: the foe tumbles on the way up.
- SLEDGEHAMMER's WHIRLWIND lifts him less the longer he's been in the air: full height (340px) from the ground or within 0.25s of leaving it, fading to half height after 1.5s airborne. Its hitbox is now a rectangle (115px to each side, 115px up, 165px down) that hits anyone whose body it touches, and it shows in the hitbox view.
- SLEDGEHAMMER's DOWN SLAM is now a downslam: in the air he dives straight down (1400 speed) and slams as soon as someone is in its hitbox or he lands, bouncing off them the same as off the ground; on the ground he slams right away. He's invincible from the start until 150ms after impact and hops a little off the ground. Its hitbox is the same rectangle as WHIRLWIND (all around him, reaching further down) and shows in the hitbox view during the dive. Grounded foes in reach are squashed flat and pinned for a flat 700ms with no bounce; airborne foes get knocked down. Hit or miss, he's stuck for 1.5 seconds afterwards.
- Fighters flattened by a smack down, DOWN SLAM or any other big squash hide their weapon and arms until they mostly pop back into shape.
- LONGSWORD's LUNGE and DOUBLE LUNGE (side, up and down special) wind up for 650ms first, frozen in place while he pulls his sword back along the lunge line. He isn't invincible during it: a hit unfreezes him, he takes the knockback, and the lunge is cancelled (the cooldown still runs).
- MALLET's SIPHONING REPAIR is now just REPAIR: each of its 3 strikes heals 4.75% KB (was 3.75%), and landing a strike no longer heals extra (was 18.75%).
- MALLET's UP / DOWN SPECIAL (TRIPLE DASH) hitbox is half as wide and no longer has an extra box under him, so it only hits along the dash.

### Fixed
- The changelog's X button sits inside the panel's corner and uses the black outline like other buttons (was a white outline, placed oddly).
- HOOKER's smack down bounce used normal gravity instead of its slow float, so the foe landed before the bat. It now floats up slowly and gets batted near the top.

## 2026-12-14

### Added
- LANDSCAPER's SCYTHE VAULT: in the air, if the white scythe's tip digs into a platform during GRUELING SLAM, UP REAP or WHIRL DROP, it catches and levers him the opposite way the tip was moving (70% of its speed, up to 800, twice a jump). GRUELING SLAM uses the vault instead of its normal hop, and WHIRL DROP ends when it catches. On the ground nothing changes.

### Changed
- HOOKER's SMACK DOWN: the slam bounces the foe straight up instead of sideways, then HOOKER bats them with a combo-finisher hit (7% plus finisher knockback, unblockable). Without his crowbar it's the normal smack down.
- HOOKER's ledge grab reaches twice as far (300px across, 300px below) and throws the crowbar grab at the ledge, then reels him in over 160ms.
- DAGGER's UP / DOWN SPECIAL also reaches 110px ahead of him (with a narrower hitbox, about 45 degrees either side of the dart), has no hitfreeze, and doesn't stop him: he keeps sliding while the slashes land. Once the first slash lands, the other two and the arc always follow, even if the foe blocks or DAGGER is hit.
- DAGGER's UP / DOWN SPECIAL (DASH): a 350ms windup, then the same-speed dart lasting 1.2x longer (156ms). He's invincible from the windup until 150ms after the move ends and passes through fighters. Whoever he pierces (reached ahead during the dart, up to 160px behind him at the end) takes 3 stunning slashes 50ms apart at the end of the dart (6%, 6%, 8%) instead of knockback. The last one launches them on a fixed uppercut arc toward DAGGER's facing (not scaled by KB), stunned for 500ms per point of KB multiplier, up to 1 second.
- LONGSWORD's DOUBLE LUNGE: the first lunge lasts 1.5x longer and moves 1.5x faster (about 2.25x the distance), and the second lunge only happens if the first one hits. Each blocked lunge costs 0.15 shield.
- HOOKER's grab windup is 500ms (was 250ms), or about 208ms if used within 600ms of blocking a hit.

### Fixed
- SLATE's up/down special, DAGGER's up/down special and TRAPPER's up special kept their full dash speed after ending, so you could fly very high or KO yourself. They now slow down when the dash ends, and any upward speed left is halved.
- Those dashes and DOUBLE LUNGE now go in a straight line: holding or releasing up, jumping or letting go of the controls no longer bends them.
- DOUBLE LUNGE and the ledge climb dash hit a blocking fighter's shield every frame, breaking it almost instantly. Each now hits a shield at most once per dash.

## 2026-12-13

### Added
- A LIVE ACHIEVEMENTS setting (on by default): achievements that don't depend on winning unlock the moment you complete them, mid-match, offline vs a CPU and online. Unfinished progress still only shows after the match. Online, the game host sends each player their live result while the match runs.

### Changed
- DEMOLITIONIST's CROWBAR SLAM, POGO SLAM and SLAM DROP: he's invincible from the start of the slam until it lands, the slams are unblockable, and he's locked facing the special's direction for the whole move.
- A parried SUPER PRY platform flies at the DEMOLITIONIST who threw it instead of the way the parrier faces.
- SLEDGEHAMMER is invincible during QUICKSLAM's dash and follow-up.
- DOUBLE LUNGE's knockback is 10% lower.
- SECRET achievements are listed last on the ALL tab.
- CPUs below VERY HARD misjudge their reach (EASY by up to 60px, NORMAL 35px, HARD 15px, VERY HARD exact) and sometimes fire a special the wrong way (EASY 25%, NORMAL 12%, HARD 5%). Recovery specials stay exact.
- DEMOLITIONIST CPUs only try SUPER PRY on platforms at least 200px tall and skip corners under another platform. A CPU that ends up on top of its platform walks off onto the crowbar instead of jumping in place. Below VERY HARD they sometimes skip it, hesitate before planting or jumping, or slam beside the crowbar.
- A secret achievement's requirement changed.

### Fixed
- SLEDGEHAMMER's charged swing no longer lands after QUICKSLAM or anything else interrupts it.
- Beating a CPU in an online lobby now counts toward mastery and BOT MASTER.
- A secret achievement that could never unlock online now works.

## 2026-12-12

### Added
- The 3rd new secret achievement, with its own icon. All 3 from this update are out now.

## 2026-12-11

### Added
- SAND ROCKMAN, ROCKMAN's 2nd variant. Unlock him with WEATHERED: as SLATE ROCKMAN, win a match while you're at 100% KB or more (online, or vs a NORMAL CPU or harder, no modifiers).
  - SAND SLASH: a combo of sand slashes that reach unusually high and low. Slashes that knock back are packed into harder sandstone.
  - GLASS FIST: the 3rd combo hit and his ground charged attack. A slash holds them while the sand hardens into a glass fist, and the crack launches them hard. SAND takes 5% backlash, gets launched just as high, pushed back a third as far and stunned half as long, then stays stunned 0.4 seconds more. A full charge skips the slash and goes straight to the punch.
  - SIDE SPECIAL, DUST DEVIL TOSS (double tap): he spins up a 150px dust devil, rides it, hops out the back and sends it rolling forward. It carries anyone it catches for small hits, then lets go with a light push as it fades. Fighters caught in the air can air dodge out at the cost of their air dodge, but not fighters caught on the ground.
  - UP SPECIAL, DUST-TOP DEVIL: he flattens into a spinning top for 10 quick hits and a last hit that always launches the same distance, slowing everyone hit for 2.5 seconds.
  - DOWN SPECIAL, SINKHOLE: he crashes straight down, squashes flat and springs back up. Anyone where he lands takes 4% and a small pop, and the ground around him becomes a wide sinkhole (300px across) for 6 seconds that sinks and slows anyone standing in it.
  - NEUTRAL SPECIAL, SANDBAG: he throws a sandbag that knocks back anyone it hits and lands as a short wall that never times out but tears open fast. Up to 2 at once. His own hits only chip them unless it's a full charge or GLASS FIST.
  - His slashes turn to glass in the DESERT heat ray and go dark like wet sand in the JUNGLE rain.
- Gold SAND for ROCKMASTER, including all of his slashes, the GLASS FIST, dust devil, sandbags and sinkhole.
- 3 new SECRET category achievements, each with its own icon.
- ALPHA TESTER, a new EXTRA achievement with its own icon. It can't be earned in a match: every account made before PRE-BETA gets it, including accounts that already exist (it shows up the next time they open the game).
- Achievements given or taken away by the developer reach you right away if you're signed in: instantly while you're in the online menus, otherwise within 30 seconds, with an unlock popup for anything new.

### Changed
- DEMOLITIONIST's TAPE PUNCH is 1.4x faster: the fist shoots out and winds back in 1.4x quicker, so each punch takes about 0.71 seconds instead of 1.
- SLATE's SLIDE no longer has its last hit. If the blade misses, pulling the dagger back in doesn't hit anymore.
- PLUNGED lasts 1 second longer (about 2.7 seconds instead of 1.7) but adds 60% more knockback instead of 100%.
- HARD and VERY HARD CPUs now use up and down specials: diagonal dashes and lunges at fighters above or below them, grapples, UP REAP, WHIRLWIND, DUST-TOP DEVIL, and the air-only dives and drops when they're over the stage. VERY HARD CPUs also use neutral specials like FISH THROW, AXE THROW, SANDBAG, the SHOTGUN, MALEVOLENT PLANTATION, SHEATHE, and BRACE to heal when they're far away. CHAINSAW is left out on purpose.

### Fixed
- SAND's dust devil and DUST-TOP DEVIL carry fighters smoothly now. Before, someone carried near a platform (like under SNOWY's tallest one) flickered between the devil and the platform.
- SAND CPU wins now count toward mastery and BOT MASTER when your save syncs with an account server that doesn't know SAND yet. Before, the sync threw those wins away.
- Pressing the alt key as LANDSCAPER no longer pulls out LAWNMOWER's mower. The alt key only does something for CHAINSAW and LAWNMOWER now.

## 2026-12-10

### Added
- Walls crack as they take damage instead of fading out. CHAINSAW's planks, MALLET's steel walls and SLEDGEHAMMER's thick steel wall each have 3 crack stages (below 75%, 50% and 25% health), and the last stage chips off the edges. Gold walls crack too.
- Broken walls fly off spinning, away from whoever broke them, instead of just disappearing. Walls that run out of time still vanish like before.
- A new ACTION KEYBINDS setting: EQR (attack E, special Q, block R, the default) or JKL (attack J, special K, block L). It works in local matches, against bots and online.

### Changed
- The settings menu scrolls (mouse wheel, drag or the scrollbar), so it's shorter.
- Charged attacks aimed sideways reach 40px further, and the weapon pivots back and crashes down 40px further out to match.
- LONGSWORD can't attack for 0.4 seconds after DOUBLE LUNGE lands.

### Fixed
- A neutral aerial can't catch the same fighter again until 0.2 seconds after they recover from it, so it can't be looped.

## 2026-12-08

### Added
- A new crash sound plays when LAWNMOWER's JOYRIDE rams someone or runs into a wall, layered with the SNOWY cannon's explosion sound. When JOYRIDE misses, the engine revs down instead of playing a whoosh.

### Changed
- LAWNMOWER's JOYRIDE revs 1.5x longer before it takes off (0.8 seconds instead of about 0.53). Each ram that lands makes his next JOYRIDE 1.15x faster than the last, and it goes back to normal speed when the 3rd ram blows up the mower. After that explosion he's also STUNNED for 0.4 seconds past his spin.

### Removed
- Death rays are turned off for now. They don't feel that good yet, so they're out while they get reworked and will come back later. Big hits still launch like normal, just without the death ray freeze and beam.

## 2026-12-07

### Added
- LAWNMOWER's side special while riding is JOYRIDE: he revs in place while a ring closes in, then floors it forward and slowly pulls a wheelie up to 40 degrees. Ramming someone does 14% and solid knockback and bounces him far back at a steep tilt while he keeps riding, stuck until he lands plus 0.3 seconds. It can't be blocked or deflected, and getting hit while he revs or rams only does damage, it doesn't stop him. Walls bounce him back too. The mower survives 2 rams that land, and the 3rd blows it up for 29% and massive knockback, launching LAWNMOWER hard in a spin too and using up the mower. The meter shows how many rams he's landed. If he misses, the wheelie slams back down and he keeps riding. EJECT is still the side special when he isn't riding.
- Links and emails in the changelog can be clicked now.

### Changed
- LAWNMOWER's explosions do 15% more KB: PLOW's grind explosion goes from 45% to 60%, EJECT from 40% to 55% and CRASH RIDE from 20% to 35%.
- LAWNMOWER's LAUNCH while riding keeps him on the mower the whole way up, and the mower blows up when the hit lands or when the move ends.

## 2026-12-06

### Added
- LANDSCAPER's neutral special is MALEVOLENT PLANTATION now, replacing SOW. It's the first neutral special you can charge: hold it for up to 1 second and your scythe swings 105 degrees back behind you, turns red and grows up to 2x its size and reach while you move at half speed. Let go to swing (it does 8% to 16% depending on the charge). If it hits, you slam them into the ground and they bounce up like SMACK DOWN, spurting 11 red seeds that grow MALEVOLENT GRASS. MALEVOLENT GRASS slows anyone standing in it to half speed and does twice as much damage as normal grass, and red seeds that land on your normal grass turn it malevolent. If it misses, you throw 11 normal seeds (SOW threw 7).
- Fully grown grass parts around anyone standing in it.
- Grass makes a sound now every time it hurts you.
- A dust burst kicks up off the ground when a fighter bounces off it after being spiked hard, and when a downslam or ROCKFALL lands.
- Hit impacts: strong hits now flash an impact on whoever gets hit, and its look depends on the fighter landing it. SWORDMAN, AXEMAN and LANDSCAPER have a sharp, spiky impact (AXEMAN's is angled 25 degrees down, LANDSCAPER's 65 degrees down). HOOKER and TRAPPER get a smaller sharp one. MALLET, SLEDGEHAMMER, SLATE, DEMOLITIONIST and TRAPPER without harpoons have a rounder blunt impact that shows up on lighter hits than the sharp one does. UP REAP always shows a blunt impact. Hits with barely any knockback show a small "wee" impact for everyone, and ANGLER shows it on every hit. Aerials only show the sharp or blunt impact once the fighter they hit is over 80% KB, and the "wee" one before that. Tilts and other hits whose knockback doesn't grow with KB always show the "wee" impact. Spikes show the fighter's own impact pointed down along the weapon. RECOIL BLAST shows a big gold blunt impact on everyone it hits.
- GUNMAN's charged shots show a yellow blunt impact when they hit instead of an explosion. The normal 5th-shot explosion is unchanged.

### Changed
- GUNMAN's RECOIL BLAST is TRICKSHOT now. He charges with the gun pointed the way you pressed, then whips it around and fires the same piercing beam straight behind him, turning to face the shot and slowing to half speed for half a second. The shot doesn't push him anymore, so there's no dash and no rocketing up or down. While it charges he moves 1.5x faster instead of slowing down, and he can air dodge during the charge with a dodge that lasts 1.5x longer.
- The ground dust also shows up when anyone spiked or slammed down hard lands, when GRUELING SLAM or WHIRL DROP drives someone into the floor, when WHIRL DROP, LAWNMOWER's crash ride or DEMOLITIONIST's slam drop lands, and when someone crashes into a wall or bounces off a plank.
- Red particles come off anyone standing in MALEVOLENT GRASS.
- LANDSCAPER doesn't grow grass by walking anymore. Every hit he lands knocks 1 or 2 seeds out of whoever he hit, and they grow grass where they land. LAWNMOWER still grows grass as he walks.
- SCYTHEMAN's grass cut resistance is halved: each cut adds half as much, and it tops out at 1.5x instead of 2x. Losing a stock resets it.
- GUNMAN has no light attacks, so tapping a direction then attacking always starts a charge for him, even standing still, like the CHARGE ATKS setting.
- Cutting MALEVOLENT GRASS heals you 3%, unless you're SCYTHEMAN. SCYTHEMAN still isn't hurt by normal grass, but MALEVOLENT GRASS hurts him too (it doesn't slow him down).
- MALLET's swing takes less than half as much shield when it's blocked (0.2 instead of 0.5).

### Fixed
- MALEVOLENT GRASS showed up dark green instead of red on some screens. It has its own dark red sprites now, so it looks the same everywhere.
- GUNMAN's charged burst played the reload sound after every shot. It plays once now, after the last one.
- The block sound played on the hit that broke your shield. Now only the shield break sound plays.
- Some attacks could still start while you were stunned. No attack starts while you're stunned now.

## 2026-12-04

### Changed
- SMACK DOWN can be seen coming now. Pressing down on the ground always starts it, even when nobody is in range, so the arm shows up every time. It freezes you in place while your arm reaches up over 220ms (you still fall if the ground drops out from under you), and getting hit during that cancels it. Pressing attack right after down still gives you your down light attack instead. After each grab, hit or miss, you have to wait 500ms before you can grab again. If they're still in range when the arm is up, you grab them and hold them up diagonally in front of you, both of you frozen, for up to 2 seconds, then you slam them down automatically. Press down or attack while holding them to slam early. If they got away, the arm drops back and you're stuck for 300ms. The grab goes straight through block, and blocking no longer breaks out of it. If you get hit while holding someone, you drop them and they're free right away.
- HOOKER's up and down special flings swing the grabbed fighter around him in a vertical circle (over his head and under his feet) instead of side to side, twice before the throw, 1.5x faster than the side fling's spin, with a short pause right before they're let go. On the ground, the bottom of the swing drags them along the floor instead of through it.
- SLEDGEHAMMER's normal swing can be interrupted now: if he gets hit before the hammer comes down, the swing is cancelled and doesn't land. His fully charged swing still can't be interrupted and lands even if he gets hit during it.

### Fixed
- ROCKMAN's PLUNGE arm (side special and the up/down dash) stayed gray with the gold skin. It's gold now.
- Afterimages (dashes, launches, downslams) of gold fighters were drawn in their normal colors. They're gold now.
- HOOKER's up special fling didn't send them down: it threw them from right above his head, so they landed on him and bounced back up. Up and down flings now let go of them just to the side of him, so the throw goes the right way. His crowbar also stays turned the way it was spinning until the swing finishes, instead of snapping sideways and hanging there after the throw.
- HOOKER could grab someone from above, land, and leave them stuck under the floor, because they were held at the same spot below him. A held fighter now can't be pushed through the floor under the one holding them.
- Fighters HOOKER grabbed were held at a fixed spot that didn't line up with his crowbar, so they floated past the end of it. They're held right on the end of the crowbar now.

## 2026-12-03

### Changed
- Aerials hit harder to escape: every aerial adds 100ms of hitstun on top of its own and makes the fighter it hits shake for a moment.
- Neutral air is a quick 2-hit jab now, borrowed from your ground combo and twice as fast. The first hit uses your first combo swing, does 2% and holds them in place in the air without knocking them anywhere, and you hang in the air with them until the second hit. The second uses your second combo swing (or your third, or the first again if you don't have one) and knocks them away like neutral air used to. Both swings play at double speed, and the second comes in half the time your ground combo takes between hits. Your weapon points straight at whoever's closest when you jab, as long as they're within 220px. It only aims from your sides up over your head, and at most 20 degrees below level on either side, so someone below you gets jabbed at that 20 degree angle instead.
- Back air is a sweep now: your weapon starts out in front of you and swings up over your head to behind you in 200ms, pivoting around you like a charged swing, and holds its first frame the whole way instead of playing the swing animation. It still hits behind you.
- Landing a block rewards you now. Blocking a hit no longer freezes you, and while you're still holding block you can press attack to drop the shield and swing right away, while they're still stuck in their blockstun. Letting go of block without having blocked anything locks your attacks for 100ms (6 frames), so you can't just hold block and let go into an attack for free.
- HOOKER's air crowbar throw impales now instead of just knocking them away. A hit sticks the crowbar in them right where it hit them along its flight path (if it only clipped their edge, they get pulled onto the crowbar instead of the crowbar jumping to them) and drives them straight down (700 speed, no bounce when they land, pinned in place if they were already on the ground) and stuns them for 1 second. It plays the ground-impact sound when they hit the ground with it. HOOKER has no weapon until the crowbar flies back to him after the stun, so he can't attack, light attack or grab until then.
- GUNMAN's charged burst fires all explosive shots: every shot in the burst explodes like a 5th shot (10% and an explosion launch each), and you get the long explosion reload afterwards.
- LONGSWORD's QUICK DRAW has no windup anymore: the slash comes out the moment you attack. He stays rooted in place until the slash is over, so it can't be used on the run.
- LONGSWORD can turn around once during his LUNGE: press the other direction mid-lunge and he reverses at full lunge speed for the rest of it. His hit goes the new way too.

### Fixed
- UPPERCUT works for fighters whose combos move them, like LANDSCAPER's 4-hit combo with its little dashes. Holding up to aim the uppercut made you hop off the ground, so the finisher came out as an up air instead. While a combo is still going and you're aiming up, your next attack now continues the combo even in the air.
- GUNMAN's shots come out of the end of the barrel now instead of from below and behind the gun, and explosive shots leave an orange trail instead of a yellow one.

## 2026-12-02

### Added
- UPPERCUT: aiming up on the 3rd hit of a combo no longer launches them straight up. Your weapon swings from in front of you up and around you (65 degrees, plus a 35 degree turn of the weapon itself), then swings back down quickly. It sends them in a curved arc like SMACK DOWN's bounce, but 1.5x as high and landing half as far away, and both the height and the distance grow with their KB. They tumble end over end through the arc and stay stunned for 1 second, so they can only act again late on the way down.
- Grinders show their hitbox in the hitbox view (F9 or the D button): a box that follows the saw blade or the mower, red while it's running and green while it's grinding someone.
- GUNMAN's shotgun shows its cone in the hitbox view.
- ROCKMAN (SLATE) is WEATHERPROOF: weather and map hazards do half as much to him. The sandstorm, blizzard and heat ray do half the damage, the blizzard's ice holds him for 250ms (was 500ms), and the rainstorm cuts his attack damage by 25% instead of 50%. Slowdowns are unchanged, and the SNOWY cannon and JUNGLE flytraps affect him normally.

### Changed
- CHAINSAW's saw and LAWNMOWER's PLOW reach only as far as they look. The new rectangle hitboxes gave them much more reach than they look like they have (the saw reached about 100px, the PLOW about 150px). The saw's hitbox is a 50x50 box around the whole saw that ends at the tip of the blade, and the PLOW's hitbox covers the mower from the back to the front wheel and is as tall as a fighter.
- GUNMAN's shotgun hits in a real cone again instead of a rectangle.
- Attacks can't hit through platforms while you're standing on something. A hit is blocked if the line from you to them passes through a platform, so you can't up tilt someone standing on the platform above you or poke someone below the one you're on. In the air you can still hit through platforms, except with spikes: spikes (down air, down tilt and ROCKMAN's ROCKFALL included) never hit through a platform.
- ROCKMAN's ROCKFALL (neutral special in the air) hits a 75x120 box that starts at the top of his body and reaches 120px down, so it no longer reaches above him. It spikes them hard downward now, at 75% of his falling speed with 300ms of hitstun, and both grow with their KB (was a small fixed sideways pop). Unlike other spikes it never bounces them back up: someone standing on the ground gets shoved hard to the side instead, and so does someone it slams into the ground. Landing it on anyone, on the ground or in the air, bounces him back up and away from them instead of landing braced next to them.
- DEMOLITIONIST's TAPE PUNCH launches harder at higher KB: its launch grows with KB to the power of 1.5 instead of in a straight line (about 2.7x the 0% launch at 100% KB, was 2x). A charged punch reaches 1.7x as far (425px, was up to 1.4x), and charged punches now hit everything they visibly reach. Before, anything past the normal 250px was missed.
- DEMOLITIONIST shakes his arm for 500ms when the tape snaps back into the case after a punch: it rattles quickly between 20 and -10 degrees three times before settling, pivoting at the back of the arm. The shake is endlag: he can't punch, tilt or start a charge until it ends.
- HOOKER's grab comes out 1.5x faster: the animation takes 250ms (was 375ms), and the grab connects when it ends.
- CHAINSAW's saw shuts off for 0.5s after his up or down special lands its launching hit, so he can't keep grinding them afterwards and the launch always goes through.
- GUNMAN's RECOIL BLAST charges 1.5x faster (about 0.53s, was 0.8s).
- Releasing a charge swings the weapon back down 3x faster.
- Every aerial that hits also stuns them past the end of their hitstun, longer the more KB they have: nothing at 0%, growing to 500ms at 100% KB and staying there above that.
- HARD and VERY HARD bots find their way to you across platforms. They plan a route from the platform they're on to yours, walk to the right spot to jump from, steer in the air and double jump at the top of the jump, and use platforms in between as steps when yours is too high to reach in one go. They also walk off the right edge to drop down to you. Before, they jumped straight up wherever they were, and if your platform hung past the edge of the stage they waited at the ledge forever. They also handle HAMMERMAN's walls and CHAINSAW's planks: they stand on flat planks, jump up from beside them instead of bonking their heads underneath, and break or jump walls on the way. A wall too tall to jump and too strong to break counts as a dead end, so they look for another way around.
- Knockback resistance (ROCKMAN's rock, and anyone else who resists launches) only cuts the part of a launch and its hitstun that grows with KB now, instead of the whole thing. A resistant fighter takes the normal base launch and hitstun at 0% and builds up toward them more slowly, so attacks that barely moved them can't chain into combos they can never escape. Attacks that don't grow with KB are still cut the old way.
- ROCKMAN's ROCKFALL hits harder the longer he falls before it connects, up to 1.5x knockback after a 500px drop, but landing it costs him KB too, up to 100% after the same drop (once per ROCKFALL). A short hop costs almost nothing.
- ROCKMAN's BRACE is easier to spot: he turns a darker stone gray, sinks a little into the ground and puts his weapon away while braced.

### Fixed
- The desktop app on Linux could start without WebGL and fall back to a simpler renderer that ignores tints, so the corner buttons came out white instead of the map's color and attack arms lost their color. It now uses the graphics card through Vulkan, with a software fallback.
- Pausing during ROCKMAN's BRACE no longer banks heals. The heal timer kept running while the game was paused, so unpausing paid out every missed tick at once, letting him heal back to full while bots were frozen. Time spent paused doesn't count toward BRACE anymore.
- Holding away from a launch during a hit freeze no longer cancels it. Hitstun kept counting down during the freeze, so on a hit with short hitstun it could run out mid-freeze, and holding the opposite direction then cut the launch down to walking speed. Anyone in hitstun when a freeze starts now stays stunned until it ends.
- The DEATH RAY sometimes barely launched them. Its freeze ate into the timer that slows a launched fighter down, and low-KB hits ran out of hitstun before reaching the blast zone, so they drifted to a stop or steered back. Once the DEATH RAY fires now, they keep full speed and stay stunned until they reach the blast zone.

## 2026-12-01

### Added
- A D button under restart in every offline match (vs CPU, 2 players and CPU vs CPU). Double tap it to turn the hitbox view on or off. The first tap shows TAP AGAIN for half a second, and the button stays pressed while the view is on. F9 still works too.
- Rectangle hitboxes and hurtboxes: hits CHANGED FROM CONED, PURE DISTANCE BASED CHECKS TO STANDARD RECTANGULAR HITBOXES AND HURTBOXES. Melee hits no longer check a circle and a facing cone from your center to theirs. Each attack is a rectangle reaching out along its aim (as long as its range, about 0.45x as wide on each side, 30-80px), and it lands if it touches the other fighter's actual body box. Spins are a box all around you, moves that hit below you add a box underneath, and spikes are cut to their height limit (60px up, 110px down). Any attack can set its own rectangle with a hitbox option. Press F9 in a match (or add ?hitboxes to the URL) to draw the rectangles in green or red and the hurtbox in yellow. Projectiles and moves that track their own collision are unchanged.
- SCYTHEMAN's UP REAP (LANDSCAPER) can't be interrupted or blocked. Getting hit during the windup no longer cancels it.
- ATTACK TRIGGERS setting. BOTH (default) works like before: tapping a direction then attack does a light attack when you're not moving fast, and attacking while moving fast charges. CHARGE ATKS turns light attacks off and makes the direction tap start a charge instead, even standing still. LIGHT ATKS turns charging off and lets light attacks come out at any speed, even at a full run. A plain attack press is your normal combo hit in every mode. Local matches only for now; online uses BOTH.
- SLEDGEHAMMER can charge his swing. While charging he pulls the hammer back through the first 7 frames of his swing instead of swinging it around. A full charge swings from there at 1.5x speed: it lands about 240ms after release (the normal swing takes 800ms), hits for 50%, breaks shields, can't be interrupted, and he can attack again after 1500ms. A partial charge does the normal swing.

### Changed
- MALLET's swing reaches 100 (was 110), and his light attacks reach 120 (was 150).
- HOOKER moves at 25% speed while holding someone in a grab (was 50%).
- Aerials (neutral, forward, back, up and down air) no longer freeze the screen when they hit (was 60ms, 80ms for down air), and charging one doesn't add freeze either. Hits on someone at 100% KB or more still get the heavy-launch freeze. A spike on the ground keeps its freeze.
- Aerials remember the direction you were holding for 150ms. Letting go of up (or left or right) just before you press attack still gives you the up air (or forward or back air) instead of a neutral air.
- In the air, holding up or down keeps your weapon pointed that way even while you drift left or right, including after an aerial ends. Before, any left or right input snapped it back to sideways. You still can't turn around in the air: left or right on its own keeps you facing forward.
- Up air hits a bigger area: it reaches 75px further below you and 50px further toward the last direction you moved, so it catches people beside and under you as you jump past them.
- Charged attacks fill in 0.65s (was 0.6s), and the 40% minimum is gone, so any attack started while running is a charge. Fighters with the standard combo hit for 7% up to 23% (was up to 10.5%) with 0 to +275 extra sideways launch (was +200).
- The DEATH RAY fires based on whether the launch would actually carry them out, not on a flat 1000 sideways speed. It no longer needs 200% KB. It needs a launch of at least 700 speed, which drops toward 400 the closer they are to the blast zone they're flying toward (700 at 1200px or more away, 400 at 400px or less), and it checks where they are, how close they are to the blast zone they're flying toward, and whether the launch heads away from the attacker, estimating how far they'll fly before their hitstun ends. Fixed or capped launches (including spikes without KB growth), rebounds and pushes never fire it. A hit near the edge can fire it at a lower speed than before, and a hit from the middle of the stage needs a much stronger launch.
- The DEATH RAY freezes the screen 2x longer (600ms plus 2x the hit's own freeze, was 300ms plus the hit's freeze) and plays a new critical hit sound when it fires. Launch trail particles hold off until the freeze ends, so the hit moment stays clean.
- Releasing a charge that swings the weapon back no longer snaps it to normal. The weapon slams down from its pulled-back angle over the attack's animation, picking up speed as it falls. Every charged hit freezes the screen longer the more it was charged, up to 150ms extra on top of the hit's own freeze. The charged hit also stuns 200ms longer than the 3rd hit (700ms base, was 500ms), and like all hitstun it grows with KB.
- A charge needs speed in the direction you aim it. Sideways still means running at 85% of top speed, but aiming down (a spike) means falling at 150px/s or more, and aiming up means rising at 150px/s or more. Charged spikes come out of a fall in the air instead of from running with down held, and a full charge still gives 1.5x damage and launch.
- Charging an attack pulls glowing sparks in toward your weapon (or toward you, if the weapon isn't out), faster as the charge fills, and the weapon shakes harder the longer you hold.
- SLEDGEHAMMER's swing can be blocked and costs half a shield. Blocking it, even with LONGSWORD's SWORD GUARD, doesn't stun, counter or slow his next attack. It just slides him back a little, and he can attack during the slide. The part of the swing where he pulls the hammer back after the hit plays 2x slower on the normal swing and 2.5x slower on the charged one, and both take longer to recover: 2000ms for the normal swing (was 1500ms) and 1500ms for the charged one.
- MALLET's up and down special dashes play a whoosh that rises in pitch with each of the 3 strikes, instead of the swosh.

### Fixed
- Combos no longer turn into an aerial partway through. The freeze after each hit made the attacker count as airborne for a moment, so the next press did a neutral air instead of the 2nd or 3rd hit and the combo dropped. Fighters frozen on the ground now stay grounded through the freeze and 150ms after it.
- Running after someone mid-combo no longer starts a charge, so your 2nd and 3rd hits come out instead of a charged finisher. Charging still works whenever you're not in a combo.
- Your weapon shows while charging up or down. Before, only sideways charges showed it.
- Holding attack as SLEDGEHAMMER no longer restarts his swing the moment it lands or flickers his hammer back to its idle pose between swings. Each swing plays all the way through, and the hammer rests where it landed until the next one.
- When HOOKER's grab misses, he pulls the hook back in (the grab animation plays in reverse) before it disappears. Before, it vanished the moment it was fully out.
- After one charged attack, later attacks no longer act charged. Before, the charge stuck around: TRAPPER kept dashing on armed stabs, CRAZER kept firing bursts, DEMOLITIONIST's tape kept its extra reach, and SLEDGEHAMMER kept swinging fast.
- CHAINSAW's neutral special no longer resets the grind toward his explosion. Tapping it in the air shut the saw off and brought it back with a fresh grind, so he could grind forever without exploding. On the ground it also skipped the cooldown after an explosion.

## 2026-11-30

### Added
- Aerials for every fighter with the standard combo (LONGSWORD, DAGGER, LUMBERER, ANGLER, TRAPPER, LANDSCAPER, SLATE, HOOKER). In the air, attack picks one by the held direction: neutral air spins the weapon around you (4%, hits both sides), forward air swings ahead (5%, diagonal launch), back air swings behind (7%, strongest launch growth), up air pops them up (4.5%), and down air is the spike. Facing stays locked in the air for these fighters, so holding back gives a back air, and quick tilt inputs don't fire in the air. Landing while an aerial is still out adds 100-200ms of landing lag (slower, squashed). Tuning lives in AERIALS in attacks.js, overridable per fighter with an aerials stat.

### Changed
- LUMBERER's dash follow-up plays his axe slash sounds instead of the swoosh.
- Shield breaks stun 1.65x longer: about 2.5s at minimum (was 1.5s), still longer when the breaking hit overflows the shield.
- CHAINSAW's explosion hits at full strength: 25% and 585px/s (was 18.75% and 439px/s), and side RAMPAGE no longer takes the side-special 0.75x on its explosion or grind, so a rampage explosion does 35% at about 731px/s.
- SPIKES have no windup anymore.
- Every attack can be charged (SLEDGEHAMMER is the only exception). Standing still, attack fires right away and holding it repeats like before. A charge starts when you press and hold attack while running at 85% of your top speed or more. Tilts (tap a direction, then attack within 150ms) work at any slower speed. It winds up right away: the fighter moves at half speed and leans back (sideways attacks also swing the weapon up to 100° around the fighter; TRAPPER and DEMOLITIONIST tuck their arms in instead), and the charge fills in 0.6s. Letting go before 40% (about 0.24s) does the regular moving attack. From 40% on it counts as a charge: fighters with the standard combo do a CHARGED ATTACK (the finisher's hit with 0 to +200 extra sideways launch, damage 1x to 1.5x; down still spikes), other fighters' attacks get 1x to 1.5x damage and launch, TRAPPER with a harpoon dashes (600px/s for 0.5s, 10% stab), DEMOLITIONIST's tape reaches up to 40% further, and CRAZER fires a burst of up to 5 shots 80ms apart. It fires on release or after 1.5s held. CHAINSAW's toggle doesn't charge, and CPUs attack instantly.
- LONGSWORD's side LUNGE is faster (900px/s for 0.33s, was 600px/s for 0.5s, about the same distance) and passes through fighters.
- Regular attacks in the air are always a push for fighters without aerials (MALLET, SLEDGEHAMMER, CHAINSAW, LAWNMOWER, DEMOLITIONIST, CRAZER).
- Tournament rooms hold 6 spectators (was 4).
- LUMBERER's attack is a 2-hit combo: the first chop shoves them forward and he dashes after them (the same follow-up as TRAPPER's armed jab), then the finisher. SWORDMAN and the others keep 3 hits.
- LANDSCAPER's attack is a 4-hit combo (3 swings, then the finisher). His scythe is 1.35x bigger with 135px reach, every swing, push and finisher shows the slash effect on hit, and the trade-off is a slower swing (550ms, was 400ms) and moving at 35% speed while swinging. Each swing steps him 20px forward, his slash effect is 1.3x bigger, and the combo's swings play a lower-pitched slash sound that varies each time.
- Tilts squash the fighter and slow them to 60% speed until the tilt's animation ends.
- The combo window after a hit is at least 250ms longer than the fighter's attack cooldown (still at least 600ms), so slower attackers can keep combos going.
- Fighters face the way they're going: the fighter icon mirrors when facing left, with a quick squish as it turns. While in hitstun it tilts away from the hit (up to 18°), and it tumbles end over end when launched at 900px/s or faster, easing back upright once hitstun ends.

### Fixed
- A shield-broken fighter no longer slides around frictionless when pushed. They stay put on the ground for the whole break.
- Getting hit while shield-broken no longer eats the break stun. The hit's stun plays out, then the rest of the break stun picks up where it left off. A KO clears the break.
- Losing a life clears every status effect: shield break, CHOPPED, NETTED, PLUNGED, CLIPPED, SUPPRESSED, leftover hitstun and stun, hit shakes, attack slows and tumbling. Burn already cleared on respawn.
- After a CLEAVE or POWER SWING that missed, LUMBERER can block again right away. Before, blocking stayed off until his next attack.

## 2026-11-29

### Added
- Online names show accounts: signed in players appear as NAME (USERNAME), or just USERNAME when they match, in place of the #TAG (guests keep #TAG). The server verifies the account token sent with the online handshake (protocol 23). Signing in sets your online name to your username once; you can still change it.
- Player profiles: hovering a signed in player's row in a lobby, tournament room or the player list covers it with a see-through black layer saying VIEW ACHIEVEMENTS; clicking opens their achievements, a read-only copy of the achievements panel (all achievements, no tabs) titled "USERNAME's ACHIEVEMENTS". The server serves it from POST /mp/account/profile.
- FOREVER PLANKS modifier (orange): planks and walls of every kind (CHAINSAW's planks, MALLET's and SLEDGEHAMMER's steel walls) never expire and only go away when broken.
- CHAINSAW chained building: in build mode, standing on a floor plank or a diagonal ramp, attack places the next plank end to end from it in the direction he's walking (or facing), continuing the floor sideways or the ramp along its slope. It only chains from the plank he's standing on, so he has to walk to the last plank to keep going; if that spot is taken, nothing is placed. Off a plank, placement aims like before.
- Special while moving in build mode places a plank the normal aimed way (bypassing chaining). Plain double-taps don't trigger it.

### Changed
- Fighters still in hitstun bounce off planks and walls (CHAINSAW's planks, MALLET's and SLEDGEHAMMER's steel walls) when they hit them at 150px/s or faster: they rebound at 1.1x the speed they hit with (up to 1200px/s) and their hitstun lasts 100ms longer. Diagonal ramps still catch them.
- CHAINSAW's explosion knockback is 1.3x stronger.
- CHAINSAW's up RAMPAGE launches 1.3x harder upward (sideways launch unchanged).
- CHAINSAW can jump in build mode again, but starting a jump from the ground needs a double-tap (two presses within 300ms). Air jumps work like normal.
- Diagonal ramps are solid from below and the sides: their collision blocks are thicker (24px, was 16px) and block fighters jumping or walking into them from underneath, so they can't be climbed onto from below like a stage platform. Fighters on top still walk and land on the smooth ramp surface.
- Flat planks and walls take priority over diagonal ramps: walking down a ramp onto a flat plank lands you on the plank, and climbing a ramp into a flat plank or wall blocks you instead of pulling you through it. The map's platforms count too: walking down a ramp into the main ground or a floating platform lands you on it, climbing into the solid main ground blocks you, and climbing up through a floating platform from below still passes through like normal.

### Fixed
- Diagonal ramps work in every match. After a match ended, ramps in the next one could let fighters fall through.

## 2026-11-28

### Added
- CHAINSAW can place diagonal planks: in build mode, hold up or down together with left or right. The plank goes right under his feet as a 45° ramp rising or falling toward the held side. A diagonal held in the last 200ms still counts, for keyboards that can't register three keys at once. Any fighter can walk up and down it smoothly, and it only catches fighters landing from above (they pass through from below, like a platform). Its small collision blocks still stop attacks.
- Accounts. SIGN IN under ACCOUNT in settings (outside matches) to sign up or log in with a name (3-16 letters, numbers or _) and password (6-64 characters). Progress still saves in localStorage, and a copy syncs to the home server (NEW YORK) after every change, at startup and when signing in, so it can be loaded on any site. The server only ever merges saves (progress can't go down), so a stolen account can't be wiped. You stay signed in until LOG OUT, which syncs first and then clears this device's progress. CHANGE PASSWORD asks for the old one and signs out other devices. Passwords are hashed with scrypt; logins, signups and syncs are rate-limited; names go through the name filter. Transfer codes still work. The server keeps accounts in server-data/accounts.json (BB_DATA_DIR).
- Lethal hits: on every map except INFINITE BRIDGE, a fighter at 200% KB or more takes 3x launch from any hit whose launch grows with KB. Fixed and capped launches don't count.
- Mastery progress display. Character select shows "n / 14 BEATEN" for the selected fighter's mastery, orange checks on variants already beaten for it, and "MASTERY WIN" on the CPU preview when a win would count. Mastery and BOT MASTER cards in the achievements menu show all 14 variants, with unbeaten ones dimmed and a name tooltip on hover.
- Achievement tabs: ALL, UNLOCKS, BOT MASTER, MASTERY, EXTRA and SECRETS, switchable with Q/E or a controller's shoulder buttons.
- DEFEAT PRIME SCYTHEMAN in SECRETS, with its own icon (achievements_primescytheman.png) and a ??? reward. It's marked IN PROGRESS, can't be earned yet and doesn't count toward the achievement total.
- Gold skins work online, with a GOLD button under your fighter in the online menu.
- The KB% number on the HUD shakes when KB goes up, harder for bigger increases.

### Changed
- Fighters hit by an up tilt stay unable to act for 0.4s after their hitstun ends (was 0.6s).
- CHAINSAW's build mode planks line up into a closed box: side walls go 95px out (was 200px) and reach down to his feet, the ceiling sits on the walls' tops and the floor plank goes right under his feet. His air neutral special plank also goes right under his feet, so he lands on it instantly.
- Buttons and outlines match the main menu (dark body, dark outline) in the online menus, map and modifier select, character select and achievements.
- Tournament room player slots are spaced further apart with thicker outlines.
- MALLET's swing shakes whoever it hits much harder.
- CRAZER's 5th shot explosion: its up/down launch is capped at 400, and its sideways launch grows with KB at half the rate (no cap).
- HARD and VERY HARD CPUs block TRAPPER's nets, and VERY HARD CPUs block ANGLER's hook.
- The tournament on Monday 11/30 is on hold because too few players signed up. Both players who reach the finals get a digital Steam gift card.

### Fixed
- CHAINSAW's regular grind can hit fighters above him again. Its upward reach is the full 100px (was 50px, too short to reach anyone standing on top of him), and the narrow sideways aim from 11/26 was reverted.
- LAWNMOWER's up special goes the way he last faced instead of always going right.
- The name filter catches slurs hidden inside camelCase names and a few more spellings.

## 2026-11-27

### Added
- MALLET's up/down special has its own 3-strike swing animation (malletswing1.3), one strike per dash. The down version plays it mirrored vertically. It has a gold version for the MALLET gold skin.

### Changed
- TRAPPER's THROW NET can be blocked by any fighter. It pops up off the blocker and keeps flying forward until it lands past them, where it can't catch whoever blocked it but still catches anyone else.
- Fighter masteries now ask you to beat all 14 fighter variants (was all 8 fighters) as a HARD or VERY HARD CPU, winning with at least 2 lives left instead of a flawless win. Progress shows as n/14 WINS. Flawless wins from before carry over, counted as a win against that fighter's first variant.
- ANGLER's GRAPPLE ignores knockback resistance. Against SLATE in his first two phases (under 100%), it pulls ANGLER to SLATE instead of pulling SLATE in.
- SPIKES launch twice as hard (except SLEDGEHAMMER's, which has its own launch).
- Fighters hit by an up tilt stay unable to act for 0.6s after their hitstun ends (was 0.3s).
- SLEDGEHAMMER's DOWN SLAM reaches 50px further downward.
- MALLET's up/down special passes through fighters during the dash, so carrying someone no longer bumps him into a sideways slide.
- TRAPPER's armed 3rd hit no longer pins. It knocks them away like a normal 3rd hit, but weaker and without growing with KB, and they stay stunned for up to 0.25 seconds after the hitstun. Landing before that ends (or during the hitstun) stuns them for 0.5 seconds instead.
- PLUNGED lasts about 1.7 seconds (was 2.5) and CHOPPED from LUMBERER's POWER SWING lasts 2 seconds (was 3).
- SLEDGEHAMMER's big swing can't be interrupted. Getting hit during the windup no longer cancels it, and it still lands on time.
- HARD and VERY HARD CPUs back away from SLEDGEHAMMER's big swing when they're in front of him and within its reach.
- Dash trails and afterimages pause while a fighter is shaking or jittering from a hit.

### Fixed
- TRAPPER's empty-handed 3rd punch no longer launches grounded fighters straight up.
- Blocking SLATE's SLIDE or PLUNGEDASH no longer leaves you PLUNGED. Each of their hits only tries once, instead of every frame until your shield broke. Blocking LUMBERER's POWER SWING no longer leaves you CHOPPED.

## 2026-11-26

### Added
- 8 fighter mastery achievements: SWORDMASTER, AXEMASTER, REELMASTER (FISHERMAN), SCYTHEMASTER, HAMMERMASTER, ROCKMASTER, CROWBARMASTER and GUNMASTER, each with its own icon. Playing as that fighter (any variant), get a flawless win (no lives lost) against all 8 fighters (any variant) as a HARD or VERY HARD CPU, with no modifiers. Progress shows as n/8 FLAWLESS WINS. Each one stays locked until that fighter's other variant is unlocked (ROCKMAN and GUNMAN start unlocked), and save codes carry mastery progress.
- SLEDGEHAMMER's THICK STEEL PLANK gets a final stand: when an attack breaks it, that attack is still stopped, whether it's a swing, a thrown weapon or a beam.

### Changed
- BOT MASTER IV's reward shows NONE instead of ???.
- CRAZER's 5th shot explosion knockback grows with KB in every direction now (its upward kick used to stay the same), at 3/4 of its old strength, with half as much upward or downward power.
- CRAZER's RECOIL BLAST pierces walls and fighters. It hits for 50% (was 40% up, 25% side and down), and each wall or fighter it goes through takes 40% off its damage and knockback for everything behind it, walls included. Wooden and MALLET walls break and let it through; a SLEDGEHAMMER wall breaks at full power but always stops the beam. Map platforms still stop it.
- Attacking while aiming down (or holding down) and down tilts are a SPIKE now, replacing the downward jab, push and down tilt for every fighter except GUNMAN, DEMOLITIONIST, CHAINSAW and LAWNMOWER (it doesn't replace the combo's 3rd hit). A 300ms windup winds the fighter back 10°, then leans them smoothly to 35° forward with the weapon pointed 25° lower (in the air they speed up and fall faster while leaning in), then a wide swing (170px, hitting anything in front, including low) that always faces left or right launches them 65° downward the way you face, for 5% (TRAPPER's armed stab keeps its damage). The down tilt version keeps the tilt's damage and a fixed launch. A fighter on the ground gets sent 65° upward instead, so it can't stunlock.
- TRAPPER's SPEARFISH ends with the same 8-stab flurry (10% total) on whoever it skewered, right before flinging them.
- TRAPPER's 3rd harpoon hit (the pin) drives airborne fighters down diagonally, away from him, at a third of the old strength, instead of straight down.
- Up tilts reach as far sideways as side tilts (150px, still 110px up), and the weapon swings up at 65° toward where you face instead of straight up. Fighters hit by one stay unable to act for 0.3s after their hitstun ends, without changing the hop itself.
- SPIKES (except SLEDGEHAMMER's) have 20% shorter hitstun than a normal hit.
- VERY HARD CPUs edgeguard with a combo: when you're standing near a ledge with them on the stage side, they up tilt you toward the drop, jump after you and SPIKE you down. SLEDGEHAMMER, DEMOLITIONIST, LAWNMOWER, CHAINSAW and GUNMAN don't use it.
- Anything launched downward (SPIKES, QUICKSLAM's follow-up slam, HARPOON DIVE, and every other downward hit) rebounds back up when it hits the floor while still in hitstun, then stops dead on the next landing instead of sliding across the floor. Pins (TRAPPER's 3rd stab, GRUELING SLAM, WHIRL DROP) don't bounce: they stop the slide and keep holding them down.
- QUICKSLAM's follow-up slam (the leap that sends them flying down) stuns 1.3x longer.
- SLEDGEHAMMER's SPIKE has an 800ms windup: he leans back, then swings a slowed-down QUICKSLAM as he leans 35° forward and smashes them 65° down with his full swing's 30% and a launch that grows with KB.
- TRAPPER's HARPOON DIVE dives 15° off straight down, toward where he faces. Running into a fighter, or landing with one within 80px to the side (130px up or down), starts a flurry of 8 rapid harpoon stabs (each playing his harpoon jab) with LEGACY SCYTHEMAN's slash effect and sound (10% total), then a 12% launch down along the dive's angle. A fighter on the ground gets launched up along that angle instead, so it can't be stunlocked. It still needs a harpoon and only uses one when it lands.

### Fixed
- Turning around after starting an attack or special no longer sends its hit the other way while the weapon still points the original direction. Your aim stays locked from the moment you start a swing until it's done, through every windup and delayed hit (SPIKES, MALLET's and SLEDGEHAMMER's swings, QUICK DRAW, SIPHONING REPAIR, QUICKSLAM, ANGLER's net, HOOKER's grab, and dashing specials like CLEAVE). A new attack still aims wherever you're holding when it starts.
- A weapon's position and angle stay put for the whole swing animation. Turning or pressing up/down mid-swing used to snap it to the new direction partway through.
- LUMBERER's power swings (CLEAVE and the up/down POWER SWING) lock his attacks for exactly 0.4s after they land. Every missed check during the swing used to add more lockout, so he could be stuck for almost a second.
- TRAPPER's empty-handed third punch launches grounded fighters strongly upward. Its weak launch could leave them on the floor for an endless punch stunlock.
- Gold skins: mastering a fighter unlocks a gold version of every one of its variants. The body, life icons, arms, held weapons and swing sheets go gold, plus ANGLER's hook and fish, LUMBERER's thrown axe, TRAPPER's harpoons, LAWNMOWER's mower, HOOKER's and DEMOLITIONIST's crowbars, CHAINSAW's planks and MALLET/SLEDGEHAMMER's steel walls. Nets and CRAZER's shots stay normal. A GOLD: ON / OFF button on the character select card turns it on or off per fighter (on by default once unlocked), and the preview shows it. Gold skins are offline only for now.

## 2026-11-25

### Changed
- Every directional special is split into an UP, DOWN and side (left/right) special. Hold up or down and press special for the new ones; double-tap left/right or press special while holding left/right for the side one. Each fighter's up and down share the side special's cooldown.
- Side specials hit at 75% of their old strength (damage and launch), except CRAZER's. Moves that pull, pin or hold someone instead of launching them (ANGLER's pull, GRUELING SLAM's pin, the net hold) only lost damage. MALLET's SIPHONING REPAIR heals 3.75% per missed strike and 18.75% per landed one (was 5% and 25%), and SLEDGEHAMMER's QUICKSLAM hits at 75%.
- LANDSCAPER's GRUELING SLAM gives him a hop forward and up (about a jump's worth) when the scythe reaches the bottom of the swing.
- LAWNMOWER getting hit while riding blows up the mower under him: 8% to LAWNMOWER, and it's back 1 second later. It used to roll off and fade out.
- LAWNMOWER's EJECT speeds up through grass. PULL CORD wait is 10s and drops to half after 150 grass cuts (was 13s and 100 cuts). PLOW's explosion does 45% with less knockback (was 60%), and its grind chip damage is halved. Holding up or down with special no longer sprays CLIPPINGS, and pressing up or down while special is held fires that special.
- CHAINSAW: the saw's chip and explosion are weaker (explosion at 75%), the cooldown after an explosion is 4s (was 5s), and RAMPAGE's cord reaches 50px (was 65). A blocked RAMPAGE bounces CHAINSAW back like a counter and turns the saw off. When CHAINSAW himself blocks, his saw starts again right after.
- During any RAMPAGE the saw's aim stays locked to the way it started, and a sideways saw only catches targets within about 37° of straight ahead.
- Combo finishers launch 600 sideways and 400 up (was 500/500). LANDSCAPER's 3rd hit launches 600/600 (was 350/700).
- LONGSWORD's QUICK DRAW stuns longer (0.675s, was 0.525s), freezes longer and shakes the victim. Its slash reaches 175 (was 150), and a QUICK DRAW from a sheathed block reaches 260 in any direction.
- SLEDGEHAMMER's QUICKSLAM follow-up is automatic: 0.4s after the first slam lands, he leaps after them and slams them down. Jumping no longer triggers it.
- TRAPPER's 1st and 2nd harpoon jabs shove the target 145px forward and dash him after them (1600 speed, stopping 80px short) when they land, so the 3rd hit, the pin, lines up.
- ANGLER's hook can be cast up (it pulls him up to a platform or reels a fighter down) and down (it reels anyone below up to him in a straight line for 15%, and never latches onto platforms).
- CPUs: EASY and NORMAL don't grab ledges or edgeguard; NORMAL blocks more (30%) and now dodges GUNMAN's MINI; HARD edgeguards and grabs ledges; VERY HARD blocks 70% of the time (was 50%). Ledge grabs only catch the outer edges of the main stage.
- The GAME! screen slams in like a stamp, with a screen shake, an echo and a new sound.
- GUNMAN's SHOTGUN has its own sound.
- The modifier achievement warning only shows in VS CPU.
- SNOWY's blizzard freeze lasts 250ms with NO MERCY on (was 500ms, which is still the normal length). NO MERCY restarts the blizzard as soon as it ends, so the full freeze could keep players frozen nonstop.

### Added
- Tournament announcement: a tournament starts Monday 11/30. Players sign up by emailing zamanarvin@sewanhakaschools.org.
- UP and DOWN specials:
  - LONGSWORD: DOUBLE LUNGE. Up/down lunges diagonally (12%, short hold), then dashes left or right for a second hit (18%).
  - DAGGER: a quick diagonal dash up or down; the first fighter it touches takes 20% with LUNGE's knockback.
  - LUMBERER: POWER SWING dashing 45° up or down, launching along that diagonal and leaving them CHOPPED.
  - CHAINSAW: up RAMPAGE grinds a fighter above for 0.39s then launches them up; down RAMPAGE (TEAR DOWN) grinds below and spikes them in the air, or rips into the ground for a wood burst.
  - ANGLER: hook cast up or down (see Changed).
  - TRAPPER: SPEARFISH (up) rises at a 30° angle toward where he faces with the harpoon pointed that way, skewers the first fighter in its path (6%), carries them and flings them along that angle (10%). HARPOON DIVE (down, air only) dives harpoon-first diagonally into a stab flurry (see below). Both need a harpoon and use one only when they land.
  - LANDSCAPER: UP REAP winds the scythe back for 0.38s, then reaps over his head; a fighter above takes 15% and gets slammed down, pinned. WHIRL DROP (down, air only) falls fast with the scythe spinning around him and pins whoever he lands on (15%).
  - LAWNMOWER: LAUNCH (up) tilts the mower 45° up for 0.5s while the engine revs and dirt turns to gold sparks, then the mower explodes (used up) and he headbutts diagonally up (18%, huge knockback), slowing into a gentle fall. CRASH RIDE (down, air only) drops him riding the mower sideways like a skateboard; landing on a fighter grinds them for 0.45s then explodes (20%, mower used up), landing on the floor bounces him back off it.
  - MALLET: a 3-stop dash at 45° up or down, swinging forward, backward, forward. The first swing that lands (6%) grabs them and carries them in front of the mallet through the rest of the dash, taking every swing after it, and the last one launches them along the dash (12%).
  - SLEDGEHAMMER: DOWN SLAM (down), a quick slam in front of and below him for 15%. WHIRLWIND (up) spins the sledgehammer around him, slightly tilted toward where he faces, while he rises straight up fast. He always rises the same height (340px) and stops dead at the top. It hits 3 times in just over half a second: the first two catch anyone near him (5% each) and carry them up with him, and anyone who touches the spin at any point before the third hit gets caught the same way; the third launches them (12%) the way he's facing, mostly sideways (700 across, 250 up). It's synced to a sped-up twirling sound, and hits land with a deeper thud.
  - SLATE: PLUNGEDASH, a quick 45° dash up or down with the dagger out that applies PLUNGED (7.5%).
  - HOOKER: up grabs above him and the fling slams them down; down grabs below him and flings them up.
  - DEMOLITIONIST: POGO SLAM (up) bounces off the ground on the tape measure, then the crowbar slam lands, still left or right, and spikes them downward (20%). SLAM DROP (down, air only) falls with the crowbar raised and slams on landing. A planted crowbar is recalled by any direction.
  - CRAZER: RECOIL BLAST up and down (see below).
- CRAZER's side special is RECOIL BLAST. A 0.8s charge (the pistol shakes on its muzzle-flash frame and a ring closes in on him, while he nearly hovers), then one thick beam straight behind him with a new sound, and the recoil launches him the other way at 1540 speed. Up fires straight down to rocket him up; down fires straight up to rocket him down. A beam hit does 40% on up and 25% on side and down (with about two-thirds of the knockback), launching along the beam. LONGSWORD can deflect it in a random direction.
- RECOIL BLAST lasts 10 shots a match, shown on his special meter. The 11th charge flashes the gun red with a sped-up alarm, then it blows up on him (10%), he says "screw it" in a speech bubble, swaps the pistol for the minigun and fires MINI. From then on every direction of his special is MINI: 1s of fire in the direction pressed (up, down, left or right), pushing whoever it hits slightly sideways and stopping them from attacking, using specials or jumping, and slowing them to 25%.
- FIGHTER INFO marks what's new this update in green and what changed in yellow (with a key at the top of any fighter that has either). Every fighter's info now covers their up and down specials, and DIR SPECIAL is called SIDE SPECIAL there. LAWNMOWER's info no longer lists the removed TRIPLE JUMP, and MALLET's and LAWNMOWER's numbers are up to date. The I key opens FIGHTER INFO from any screen (not while typing in a text box), showing the fighter you have picked or the last one you looked at. During an online match the game ignores your keys while it's open.
- Fighters can say lines in a speech bubble that looks like online quick chat and works offline and online.
- Invite links: online lobbies have an invite code and a COPY LINK button. Opening the link starts the game straight into that lobby, private ones included.
- Tournament matches online. A HOST TOURNAMENT MATCH button on the online home screen asks for a code, which the server checks against the comma-separated codes in `BB_TOURNAMENT_CODE`, one per tournament, so several tournaments can run at once. Each code can have one room open at a time (rooms are off when it isn't set; wrong codes count toward the same 10-per-minute limit as invite codes). The room is always 1v1, private (joined by invite link or invite) and has no modifiers.
- The tournament host doesn't play. They see a COPY INVITE LINK button, a KICK button for every player and spectator (kicked players can't rejoin that room), SPECTATE buttons on player rows, a SEE VIEWERS button that lists everyone watching (with PLAY and KICK for each), a STAGE button that picks which player chooses the stage (that player gets a PICK STAGE button that opens the stage select screen), START, NEW SET and CLOSE ROOM (press twice). Host controls only work between matches.
- The first 2 people to join by invite link are players. Anyone online can watch: tournament matches show up at the top of BROWSE LOBBIES with a gold tint and outline, who's playing, whether it's live, and an n/4 WATCH button, and watchers can join at any time, even mid-match (they're dropped straight into the live match). Up to 4 viewers plus the host.
- The room's status line spells out what's happening for viewers: waiting for players, banning (n/2 in), picking fighters (n/2 ready), about to start, or match in progress, with who's playing.
- Tournament match rooms show a READY! overlay on a player's row once they ready up, like normal lobbies.
- Bans: each player presses BAN, which opens the fighter picker as BAN CHARACTER (a see-through red box with an X marks the fighter, and the button says BAN), and picks the variant to ban without changing their own fighter. The room shows live when each player has banned (the line pops when it changes), but which fighter stays hidden from the opponent and spectators until both players have banned. Then both bans are shown, the READY button appears (it's hidden until both bans are in), and neither player can ready up with a banned variant. A player can ban while waiting for their opponent, and that ban carries over when the opponent joins. Bans stay for the next match with the same two players, and clear when a player changes after both bans were in, or when the host presses NEW SET.
- Every variant can be picked in a tournament room, unlocked or not. Leaving the room puts a locked variant back to the fighter's first variant.
- Spectating: the host and spectators watch the match live with a SPECTATING banner, no controls and chat bubbles they can read but not send. ESC twice stops watching, and WATCH in the room jumps back in. At the end they see who won and a BACK TO ROOM button. Players get BACK TO ROOM too, and the room keeps everyone between matches.
- A tournament match takes 2 of the server's match slots instead of 1.
- Tournament matches don't count toward achievements or unlocks.
- Online results screen: instead of a plain VICTORY/DEFEAT box, online matches (Quick 1v1, lobbies, tournaments, and for spectators) end with a panel that drops in and types out like the offline one: "[PLAYER NAME] WINS!" in the winner's color, a line under it (VICTORY, DEFEAT, YOUR OPPONENT LEFT, and so on), each player's name and fighter, and their KOS, MAX KB and DAMAGE. The game server sends the stats with the match result. Endings with no stats (a crash or a lost connection) fall back to the old box.
- Tournament set record: the room counts each player's wins while the same two players stay in. It shows as "N WINS" on their row and as a SET WINS row on the results screen. It resets with the bans when a player changes, or when the host presses NEW SET (was RESET BANS).

### Removed
- LAWNMOWER's triple-jump mower ditch.

## 2026-11-23

### Changed
- CHAINSAW's unlock now takes 1 win as LUMBERER without being KO'd instead of 2. Saves already at the new goal (1/2 before) are marked done when the game loads, and the ACHIEVEMENT UNLOCKED notification shows on the main menu.
- Online achievement progress needs 30% damage dealt in the match, whatever the player count (was 100%, 75% with 3 players, 50% with 4).
- The online 10-second AFK check that denied achievement progress is gone. The 20-second AFK kick stays, and so does the rule that no one gets progress if a player is AFK or gone for half the match.
- HOOKER's GRAB fling knockback scales with the target's KB again, at half rate: 1 + 0.5 x KB%, so 1.5x at 100% KB and 2x at 200%.
- HOOKER's air crowbar throw recoil (push and lift) is halved when there's no platform under him, so it can't be used to fly.
- NORMAL bots no longer ledge grab or SMACKDOWN, and react slower: 220ms between decisions (was 140), 300ms extra wait after each attack (was 150), 40% chance to pass on an opening for 400ms (was 25% for 300ms), 300ms block reaction (was 200).
- Air dodge invincibility lasts 450ms (was 350). For that whole time the dodging fighter passes through other players instead of colliding with them.
- Horizontal hits (same-level hits, whatever their lift) can launch upward at most 500, no matter the knockback growth. Horizontal knockback is unchanged. GUNMAN's shotgun follows the same cap; HAMMERMAN's QUICKSLAM does not.
- The modifiers page (offline and the online host's modifiers screen) shows a red line under the title saying matches with modifiers don't count toward achievements. The first time a player turns on a modifier, or sees an online lobby with modifiers, a one-time HEADS UP popup says the same. The online lobby's modifier list shows it too.
- The READY TO FIGHT bar on character select no longer touches the grid or the cards: the fighter cards start 22px lower (shorter preview), the bar is 34 tall with smaller text, and it darkens on hover and flashes darker when clicked.
- In VS CPU, the BOT MASTER progress line on the CPU card moved above the fighter name, away from the READY button.
- Online menu rework: the left panel shows only the name button, your fighter (icon, name, variant) and a big SELECT CHARACTER button. It opens a SELECT CHARACTER overlay with a grid of every fighter (a red frame slides to the selected one with the hover sound), a live preview cycling through their attacks, variant arrows that skip locked variants, the fighter's one-liner, ADVANCED INFO and DONE. Arrows/WASD, I, ENTER/SPACE/ESC and controllers work in it, and C opens it from the online menu. The old arrows, SWITCH VARIANT and ADVANCED INFO buttons in the side panel are gone.
- Pressing I in the online menu opens ADVANCED INFO for your fighter.
- ADVANCED INFO shows the fighter's one-liner (like "Beware of the chopping axe.") under the variant name. The icon shrinks to fit when the line runs long.

### Fixed
- Attempted fix: touch controls on phones and iPads could stop responding mid-match until the player switched tabs, when the device dropped a touch without an end event (system gestures, palm touches). The on-screen buttons and thumbstick now follow the fingers actually on the screen on every touch event, release anything no longer touched, and release everything when the game loses focus.

## 2026-11-22

### Added
- ACHIEVEMENTS: a scrollable overlay listing every achievement with its icon, name, requirement, reward (NONE, a variant unlock, or ??? for one that's planned) and progress. It opens from a new button under the settings button on the main menu, map/modifier select, character select and online lobby, and from an ACHIEVEMENTS row in the settings during a match. At the end of a match that counts, notifications slide in from the bottom-right corner (up to 4 stacked at a time) for every achievement that moved: a progress bar filling from the old value to the new one, or for a finished one, an ACHIEVEMENT UNLOCKED card with a yellow flash that grows and fades behind it. New sounds for the slide-in and the unlock.
- The achievements button takes on the selected map's color on map and character select, the same way the settings button does.
- Achievements count only with no modifiers, either online or against a NORMAL CPU or harder. BOT MASTER counts against any CPU, still with no modifiers.
- Variant unlocks: the first variant of each fighter is free and the second is unlocked by an achievement done as the first:
  - CHAINSAW: win 2 matches as LUMBERER without being KO'd.
  - LAWNMOWER: win a match as LANDSCAPER after cutting 100 grass.
  - TRAPPER: KO someone as ANGLER while still at 0% KB.
  - DAGGER: win a match as LONGSWORD with 5 SWORD GUARD counters.
  - SLEDGEHAMMER: win a match as MALLET while below 0% KB.
  - DEMOLITIONIST: win a match as HOOKER with a KO from a GRAB fling.
- Locked variants can still be previewed on character select but can't be readied, and the online lobby skips them. This goes for CPUs on character select too, so you can't fight a variant you haven't unlocked yet.
- WHAT A DAMN BLOCKHEAD!: block 500 hits in total. Reward: NONE.
- BOT MASTER I-IV: beat every fighter and variant (14 in all) as an EASY, NORMAL, HARD and VERY HARD CPU. Only BOT MASTER IV has a reward (??? coming soon).
- In VS CPU, character select puts a yellow checkmark on every fighter whose variants you've all beaten at the CPU's selected difficulty, plus DEFEATED across the top of the CPU card's preview when the exact variant shown is beaten, and shows that difficulty's BOT MASTER progress under it. Both update when you change the difficulty.
- Progress is saved in localStorage. To move it to another browser, GET TRANSFER CODE uploads the save to the online server and shows a short code (like K7F-2QX) that works once and expires after 10 minutes; ENTER TRANSFER CODE on the other browser loads it and merges it with what's already there. The server keeps codes in memory only and limits each address to 10 codes and 20 redeem attempts per 10 minutes.
- A restart button under the settings button during offline matches. It pauses the match and asks "Are you sure?" with YES (restart) and NO (resume). Hidden in online matches and once the match is over.
- Online matches send each player their own match result when the match ends (protocol version 16).
- Online achievement progress also needs at least 100% damage dealt in the match (75% with 3 players, 50% with 4) and no AFK flag. If any player spends half the match AFK or gone, no one in it gets progress. When someone leaves or gets kicked and that ends the match, everyone still in it now gets their results.
- Online AFK check: time with no new input while not in hitstun adds up after the countdown. At 10s total the player's achievement progress for that match is denied; at 20s they're kicked ("YOU WERE KICKED FOR BEING AFK") and the match continues or ends as if they left. A win by AFK kick gives no achievement progress.

### Changed
- HOOKER's GRAB fling knockback no longer grows with the target's KB.
- HOOKER's CROWBAR VAULT tips over 1.7x faster (0.094s instead of 0.16s).
- LAWNMOWER's PULL CORD wait after losing his mower (PLOW explosion, EJECT or the triple-jump ditch) is 13s instead of 8s. Every grass he cuts that match shortens it a little, down to 6.5s at 100 cuts. Each grass cut flashes a clock over him (like LANDSCAPER's resistance shield), tinted from white toward blue as he gets closer to 100 cuts.
- CHAINSAW's RAMPAGE shoots the running saw out on a black cord: it shoots out fast and slows down as it reaches its full 65px over the first 0.3s, holds, then reels back in over the last 0.35s, and the saw's grind reach and aim range grow with it. RAMPAGE's faster cutting and stronger explosion are unchanged. CHAINSAW bots use it to catch targets 100-150px away.
- LAWNMOWER's CLIPPINGS no longer drain shields when blocked.
- LAWNMOWER's PULL CORD swing reaches 140 instead of 125.
- Bots: HARD and VERY HARD HOOKER bots carry a grabbed fighter toward the edge before flinging. HOOKER bots vault when the target is more than 200px above them. TRAPPER bots throw harpoons at targets 220-750px away, keeping 2 for melee unless the target is off-stage. Every bot air dodges toward the stage during recovery once its jumps are used up.
- The name filter catches a few more words.

### Fixed
- AIR DODGE could launch a fighter about 560px up when used at the top of a jump or while falling. Its upward speed is now capped at 400 (a normal jump), so it adds at most a jump's worth of height. The sideways push is unchanged.

## 2026-11-21

### Added
- Off-screen pointers: when a fighter leaves the camera view, an arrow in their color (CPU color for bots) sits on the screen edge pointing at them. It shrinks the farther away they are.
- New sound effects for the SNOWY ARENA cannon's shot and the cannonball's impact, plus a reworked hover sound on the character and map select screens.
- The match countdown runs 1.2x faster (about 3.3s instead of 4s), sound included.

### Changed
- MALLET's heavy swing deals 0.08 damage to walls instead of 0.5, so it no longer breaks SLEDGEHAMMER's THICK STEEL PLANK in one hit.
- SLEDGEHAMMER's THICK STEEL PLANK no longer fires SNOWY ARENA cannonballs at the nearest fighter. The ball bounces back off the wall the way it came at about half its speed, keeps its normal color, and falls to the ground, still hitting anyone in its path (credited to SLEDGEHAMMER, who can't be hit by it).
- CROWBARMAN's GRAB has a longer windup (0.375s instead of 0.25s) and he slows to 0.15x speed during it. A missed grab retracts the crowbar quickly instead of hanging there, and the attack lock after it is 0.975s.
- SNOWY ARENA's ground is narrower (1350 wide instead of 1750) and its art got a touch-up.
- Bots: NORMAL bots block less often (15% instead of 25%) and react to attacks after 0.2s, HARD bots after 0.09s. HARD bots take 0.45s to notice a LONGSWORD counter block before backing off. HARD and VERY HARD bots back away from a CROWBARMAN GRAB that's winding up toward them.
- SLATEMAN bots use their slide from much farther away, steer it toward their target, and brake before sliding off ledges.

### Fixed
- SCYTHEMAN's GRUELING SLAM missed if he was hit while it was landing.

## 2026-11-20

### Added
- AIR DODGE: pressing block in the air does an upward dodge instead of blocking. It pushes at 450 speed, straight up or diagonally up toward the direction held (or the way the fighter is already moving), and gives 0.25s of invincibility. One per time in the air; it recharges on landing or grabbing a ledge. It doesn't need or use shield, can't be used in hitstun, and normal movement can't cancel the push for 0.2s. Bots use it when they'd block in the air.

### Changed
- Blocking only works on the ground. Leaving the ground while blocking drops the shield.
- SLEDGEHAMMER's big swing and QUICKSLAM's second hit cost 1.2 of a shield when blocked, so they break any shield in one hit (LONGSWORD's included).
- SLEDGEHAMMER's attacks go through his own THICK STEEL PLANK again, and his bot waits behind its wall and attacks through it like MALLET's.
- CROWBARMAN's GRAB (HOOKER included) can't be blocked.
- CROWBARMAN moves at half speed while holding someone with his GRAB.
- The name filter catches more kinds of bad names.

### Fixed
- CROWBARMAN could spam his air neutral special to fly while falling back in after a KO.
- Players whose connection silently died stayed connected to the server and counted as online. The server now drops them.

## 2026-11-18

### HOOKER REWORK + NEUTRAL SPECIAL
- HOOKER's neutral special is CROWBAR VAULT. On the ground he plants a little crowbar in front of him, tips it over, and gets launched about twice as high as a normal jump with a little forward push. Letting go of jump doesn't cut the vault short, and he keeps his double jump. The crowbar flies off spinning, swings out ahead of him and curves back into his hand; he can't vault again until he catches it. Getting hit while it's planted cancels the launch. It does nothing in the air for now.
- HOOKER's GRAB has a new spin throw. Pressing attack while holding someone swings them all the way around him on the end of the crowbar (passing behind him on the back half of the spin) before flinging them on the last frame of the spin, with a slowed-down whoosh. The spin moves in choppy steps that match its 7 frames.
- HOOKER's GRAB fling is a real hit now: it deals 0.04 damage and its knockback grows with damage (1000 sideways and 600 up at its base, instead of a flat 1000/200 push). It goes the way you're holding, or the side they were grabbed on.
- After pressing attack to start the spin throw, HOOKER can't attack or tilt for 2 seconds.

### Added
- HIT PARTICLES setting (ON by default) in the settings panel. Turning it off hides the white hit pixels, both offline and online; online, each player's choice only affects their own screen.
- A new STRONG knockback level at 60%. It only adds hit freeze: a launch from a fast enough hit freezes 1.25x as long.
- SLEDGEHAMMER dashes into QUICKSLAM: a quick 0.112s dash at 1000 speed (about the same distance as AXEMAN's side special, 1.25x faster) while holding the new rising frame, then the slam plays from there. Getting hit mid-dash cancels the slam.
- SLEDGEHAMMER's THICK STEEL PLANK deflects SNOWY ARENA cannonballs like LONGSWORD does: the ball fires back at 3x speed at the nearest other fighter, credited to SLEDGEHAMMER. Each wall deflects a given ball once, and his own deflected balls pass through his wall.
- The main menu checks the online server every 10 seconds, so the ONLINE count, WAITING count and SERVER OFFLINE status stay current while you sit on the menu.

- SNOWY ARENA's blizzard is easier to read: when its 35% damage lands, each fighter is encased in a see-through light blue ice copy of themselves, frozen mid-stretch for 0.5s, before the ice shatters with a new ice-breaking sound. Getting hit breaks the ice early.

### Changed
- The blizzard slows fighters to 0.75x instead of 0.5x.
- WEATHER HAZARDS is now an orange modifier instead of red.
- Every attack that hits downward (aim more than 0.7 down) into a grounded fighter now launches them a fixed 500 sideways (away from the attacker) and 200 up, with no growth, whether the attacker is grounded or airborne. This replaces each attack's own spike values and stops weak downward hits like LAWNMOWER's PULLCORD from pinning people into the floor. Moves that deliberately pin a grounded fighter (FISHERMAN's harpoon finisher, GRUELING SLAM) still do.
- HEAVY and VIOLENT launches freeze 1.5x as long, including their existing freeze bonuses.
- Hit particles: half as many (5 per hit), each one lasting 0.45-0.65s and staying fully visible until the last 20% before fading, 2-4px in size, flying in a wider falling arc and moving in slightly choppy steps. Harder hits make them faster, straighter and shorter-lived. HEAVY, VIOLENT and ULTRA hits no longer spawn them at all.
- SUPER PRY's crashing platform has 1.3x the horizontal and 1.8x the vertical knockback (877.5/742.5 instead of 675/412.5). LONGSWORD's batted platform keeps its old knockback.
- DEMOLITIONIST's TAPE PUNCH stops at walls and deals 0.13 damage to them (one punch breaks an AXEMAN plank, four break SLEDGEHAMMER's).
- SNOWY ARENA cannonballs cost 0.4 of a shield to block instead of a full shield, and launch at 85% of their old strength (382.5/357 instead of 450/420).
- SLEDGEHAMMER's QUICKSLAM follow-up uses its own animation and stays facing the slam's direction instead of turning upward when you press up.
- Downslams take a double-tap of down in the air (two presses within 0.3s) instead of holding down. Double-tapping before a fighter's minimum air time queues the downslam for when it's allowed; landing or getting hit cancels it.
- DEMOLITIONIST's TAPE PUNCH has 1.4x the horizontal knockback (560 instead of 400).
- SUPER PRY's crashing platform ignores knockback resistance (SLATEMAN's armor, SCYTHEMAN's grass cuts, heat).
- The wedged SUPER PRY crowbar is a one-way platform: you can jump up through it from below and pass through its sides, and still land on top of it.

### Fixed
- DEMOLITIONIST's TAPE PUNCH went straight through walls without damaging them.
- SLEDGEHAMMER's QUICKSLAM follow-up always dashed to the right when he was facing left.
- A cannonball deflected a second time kept its old speed for the rest of that frame.
- DEMOLITIONIST's tape case always pointed sideways while idle. It now points up or down when he's facing that way, and a punch with no direction held goes the way he's facing, including straight up or down.

## 2026-11-17

### Added
- JUNGLE ARENA's weather hazard, the RAINSTORM. Rain fades in over the whole arena (with its own fade-in and looping rain sounds) and lasts 5 seconds. It deals no damage, but while it's raining every fighter has a light blue tint, moves at 0.8x speed, deals half damage with every attack, and is more slippery on the ground: they speed up and slow down at 0.4x the usual rate, so they slide before stopping. A flytrap that catches someone during the rain holds them twice as long (6 seconds instead of 3) and gulps twice as many times (12 instead of 6).
- The desktop app updates itself. Each time it starts, it checks for the newest version of the game and downloads only the files that changed, showing the progress on a loading screen, then starts the game. If it's offline or the check fails, it starts the version it already has. If an update ever needs a newer app, it asks the player to download the new app from the Releases page or keep playing the version they have.

### Changed
- BLOCK BATTLE!!'s APP ICON has been updated to be less outdated
- JUNGLE ARENA no longer borrows DESERT ARENA's sandstorm (and its damage and wind) as its weather hazard.
- JUNGLE ARENA's light shafts and shadow strips fade out over 1.5 seconds when a RAINSTORM starts and fade back in over 1.5 seconds when it ends.
- When a game is out of date with the online server, the message now also says to restart the desktop app.
- DEMOLITIONIST's TAPE PUNCH reaches 250px instead of 350px and its knockback is much lower (400/220 instead of 700/520, still growing with damage). Each punch now takes exactly 1 second from start to finish (the fist shoots out over 0.3s, then the tape winds back in for the rest of the second) instead of a 1.5 second cooldown. Holding up or down aims it straight up or straight down; when he isn't ANCHORED, a vertical punch recoils him the opposite way.
- When a TAPE PUNCH is countered by a timed block, the tape snaps back in a quarter of its remaining wind-in time and the counter hits DEMOLITIONIST once the tape is back, instead of right away.
- DEMOLITIONIST's tape case no longer kicks back after a punch.
- DEMOLITIONIST's CROWBAR SLAM is 3.6x faster: one continuous swing over about 0.8 seconds, then he slowly puts the crowbar back on over 2 seconds (about 2.8 seconds in total, down from 4). While it winds up he rushes forward at 2.5x his walk speed and can't turn around; once it lands he's at 0.6x his usual speed until the crowbar is back on. It now hits exactly like a SMACK DOWN (25%, but squashed flat and bounced away) instead of 20% and a 2-3 second implant.
- SUPER PRY: the wedged crowbar is solid (anyone can stand on it or bump into it), and the downslams have to land on top of it. Each notch tilts it further out from the platform instead of sinking it, and when the notches fade it leans back to where it started. When the platform tears out, the crowbar gets flung off and a new one flies in onto his back 2 seconds later (no PLANT or CROWBAR SLAM until then) instead of flying straight back.
- SUPER PRY's falling platform launches half as hard (675/412.5 instead of 1350/825), so it's no longer a near-guaranteed KO. Its warning column is wider (150px instead of 90px) and brighter red, the ! is bigger and white, and a new danger alarm plays when it appears.
- The SUPER PRY platform can be blocked; blocking it costs 2 full shields, so it always breaks the shield. LONGSWORD's SWORD GUARD deflects it instead: it flies off sideways, spinning, and hits everyone else in its path once for 30% with 5/8 of the platform's knockback.
- When a hit costs more shield than the blocker has left, the shield-break stun is longer: 1.5s plus another 150% for every full shield of overflow.
- JUNGLE ARENA's flytraps reach 475px instead of 375px.
- CPUs playing DEMOLITIONIST stand next to the wedged crowbar, jump onto it and steer over its top before downslamming for SUPER PRY.

### Fixed
- Replaced or edited images and sounds now update right after a deploy. Every game image and sound is loaded with a version tag taken from its contents, so browsers and hosts can't keep serving an old copy.

## 2026-11-16

### Added
- DEMOLITIONIST, a new CROWBARMAN variant with his own body sprite. He has no combo; his attack is TAPE PUNCH. Each press shoots the metal fist on the end of his tape measure out of the tape case, up to 350px, with a ratchet sound, and it hits the first opponent anywhere along its path, stopping on them, for 6% with real knockback that grows with damage. The tape case stays kicked back for 0.5s while the tape winds in, and there's a 1.5 second cooldown between punches, the longest of any fighter's attack.
- DEMOLITIONIST's tilts: RULER UP (straight up), FLOOR MEASURE (a low poke at the feet that pops them up) and QUICK TAPE (a short straight punch). Each is a fixed-length tape poke for 3.5% with no knockback growth, no recoil and no wind back, with a 0.2s cooldown between tilts.
- DEMOLITIONIST can downslam after only 0.25s in the air instead of the usual full second, so the 3 downslams for SUPER PRY are much quicker to pull off.
- DEMOLITIONIST is ANCHORED while his crowbar is on his back: 0.6x walk speed and 0.8x jump height, and his punches have no recoil. Without the crowbar he moves normally, but every TAPE PUNCH launches him backwards a little.
- DEMOLITIONIST's neutral special, PLANT. On the ground, he slams the crowbar into the ground just in front of him (0.3s). Pressing it again while touching the crowbar straps it back on. A TAPE PUNCH that ends right at the planted crowbar latches on and ZIPs him straight to it.
- DEMOLITIONIST's directional special, CROWBAR SLAM. In one slow, continuous swing over 3 seconds he hauls the crowbar off his back, up and over, and down about 175px in front of him, then puts it back on (4 seconds in total). It hits for 20% and implants them like GRUELING SLAM, but longer (2s on the ground, 3s if they're caught in the air), and they're squashed flat for as long as they're stuck. It runs alongside his attacks, so he can keep punching and walking while it winds up; nothing can interrupt it once it starts, not even getting hit (only getting KO'd stops it). The 3.5s cooldown starts after it ends. While the crowbar is planted, the same input calls the crowbar back from anywhere instead (and starts the cooldown).
- SUPER PRY. Planting the crowbar within 40px of a bottom corner of a platform's image (where it meets the ground he's standing on) wedges it into that corner, with a heavier clang, a dust burst and the platform shaking. Each downslam he lands on the wedged crowbar drives it in a notch, plays a rip sound, cracks the platform a bit more and shakes it. The notches fade after 4 seconds without a new one. On the 3rd notch the platform tears out in a big explosion and flies off the top of the screen spinning while the crowbar flies back onto his back. Anyone standing on it just drops instead of getting carried off. About 1.4s later a red column with a flashing ! locks onto the nearest opponent and follows them, and the platform comes down on them over the last 350ms, still turning, homing in slowly behind the column, timed to land as the falling whistle ends. It crashes down with a slam and an even bigger explosion. It hits for 85% with a huge launch, a real KO move, then stays where it crashed for the rest of the match, tilted, and anyone can stand on it. If there's no ground where it comes down, it falls off the map. Each platform can only be pried once.
- CPUs can play DEMOLITIONIST: they punch as soon as the tape can reach you, use CROWBAR SLAM up close, and block when one of his slams is about to land on them. They also go for SUPER PRY on their own while their opponent is far away (450px+) or off the stage: they walk to the nearest platform corner on their ground, plant the crowbar, then jump and downslam onto it until the platform rips out, giving up if the opponent comes within 220px.
- DAGGER's new directional special, PLUNGE (double-tap left/right), replacing QUICKSTEP there. He dashes forward in 5 short bursts and stabs at each stop: the first four hits deal 5% each with a small push that keeps the opponent in front of him, and the fifth deals 10% with real knockback, 30% in total.
- DAGGER's neutral special, QUICKSTEP. He vanishes in a puff of smoke for 0.18s (invincible while gone), reappears about 150px away in the direction held (up, down, nothing for straight ahead, or up/down plus left/right for diagonals; he stops short of the main stage and walls instead of going into them), then, only if the blink passed through an opponent, darts about 100px straight back at them, hitting for 7.5%. 0.6 second cooldown. Plain special + left/right and double-taps are still PLUNGE.
- A SCREEN SHAKE setting with DEFAULT, REDUCED (40%) and NONE. It's saved with the other settings and also applies in online matches, where the server now sends the shake separately from the camera.
- ANGLER's neutral special, FISH THROW. He winds his arm up with a fish in his hand and flings it forward. The fish flies under normal gravity and never travels more than 200px forward (after that it just drops). It hits the first opponent in its path for 6% with a small push (no knockback growth), then flies off backwards, spinning fast as it falls off the map. If it misses, it lands on the ground and fades away. There's no limit on fish; the windup is what keeps it in check. The three fish colors take turns. LONGSWORD's SWORD GUARD bats it straight back at ANGLER 1.3x faster, hitting him with the fish's hit (credited to LONGSWORD).
- LUMBERER's neutral special, THROW / RECALL. Pressing it throws his axe forward in a spinning arc. It hits the first opponent it touches for 7% with a small push (no knockback growth) and leaves them CHOPPED for 0.5 seconds, then drops; otherwise it sticks into the first platform, ground or plank it lands on (planks take 0.3 damage, and if one breaks the axe keeps going). 1.5 seconds after the throw, or as soon as it reaches the edge of the map, the axe RECALLs itself: it flies straight back to him, speeding up, and hits every opponent it passes through once for 5% (no CHOPPED). There's no manual recall, so the axe can't be spammed back and forth. While the axe is out he can't attack, use tilts or POWER SWING, and he always has it after respawning. LONGSWORD's SWORD GUARD bats it straight back at LUMBERER 1.3x faster, hitting him with the throw's hit (credited to LONGSWORD), and he catches it.
- JUNGLE ARENA's map danger: mud pillars with flytraps. Every so often 1-2 mud pillars rise out of the bottom of the arena at random spots, jittering as they come up, to 300-500px above the bottom. They're solid, and always stay at least 50px from every platform's hitbox (so they can come up under a scaffold top but never block one). A flytrap head sits on top of each pillar's stem. It turns to follow the nearest player (each flytrap picks a different player when it can) for 5 seconds, then lunges out on a green vine at its target if they're within 375px, waiting up to 3 more seconds for them to come in range. A caught player is held in the closed flytrap for 3 seconds, taking 3% every 0.5s (18% total) and can't be hit by anything else, then gets spat out toward the middle of the arena. Then the pillar sinks back down. NO DANGERS turns it off.

### Changed
- Heavy, violent and death-ray launches no longer shake the screen. Instead, the launched fighter jitters in place for the length of the hit freeze (3-6px for heavy, 8px for violent, 12px for the death ray).
- Projectiles LONGSWORD bats back with SWORD GUARD while SHEATHED now deal 1.2x their normal damage: GUNMAN's shots, the SNOWY cannonball, TRAPPER's harpoon, LAWNMOWER's EJECT, LUMBERER's axe and ANGLER's fish.

### Fixed
- ANGLER's GRAPPLE no longer bounces the reeled-in opponent back out. Being yanked in at high speed counted as a crash into ANGLER, which rebounded them. Players being reeled in by GRAPPLE, and ANGLER himself while GRAPPLE pulls him to a platform, can't crash-rebound for the length of the pull.

## 2026-11-15

### Added
- An alpha desktop app of BLOCK BATTLE!! for Windows (installer and portable .exe), macOS (universal .dmg) and Linux (.AppImage), built with Electron and published on the GitHub Releases page by a new release workflow. The website is still the recommended way to play during the alpha. Press F11 in the app for fullscreen.
- GUNMAN's new neutral special, SHOTGUN, replacing the grenade (CHUCK). A close-range blast that hits every opponent in a cone in front of him (up to 200px, roughly 40 degrees either side of where he aims) with the grenade's old hit: 8%, 0.5s hitstun and the same knockback. Each shot kicks him back a little. He has 2 shells; after the second, they reload together in 1.2s.
- GUNMAN always shows the last gun he used (pistol, MINI or shotgun) instead of hiding it between shots. He starts holding the pistol.
- LONGSWORD's neutral special, SHEATHE. Pressing it puts the sword away with a light shove (range 100, 2%, no knockback growth). While sheathed he moves 1.25x faster. His next attack, basic or tilt, becomes a QUICK DRAW: he's rooted for a ~0.27s windup, then slashes for 12% with strong knockback that grows with damage (range 150), with its own QUICK DRAW sound. He can block while sheathed with SWORD GUARD as normal (counter and deflect included), but his shield drains twice as fast while held. When a hit actually lands on that block (and his shield survives), he QUICK DRAWs straight into the attacker: no windup, the draw animation and sound, and the same 12% slash on top of the counter. The QUICK DRAW slash can't trigger the death ray. A hit during the windup cancels it and leaves the sword drawn. Pressing neutral again while sheathed does the QUICK DRAW right away (windup and slash included), and LUNGE draws it too. He's always drawn after respawning.
- SLATEMAN's neutral special, BRACE. On the ground, pressing it turns him to stone with a rock-break sound and locks him in place: he heals 10% KB once every second (down to 0%) with MALLET's green heal flash, and he's locked in for at least 1 second. After that, pressing special again or any other button (move, jump, attack, block) ends it, and that button goes through right away. Leaving the ground ends it at any time. A hit also ends it, but that hit deals 1.5x less damage (2/3). Burning in the DESERT heat ray doesn't break it. Touch buttons other than S grey out for that first second.
- SLATEMAN's air neutral special, ROCKFALL. He turns to stone and drops straight down fast, invincible for the whole fall, hitting anyone right below him once for 4% with a small push, then lands with a dirt burst and goes straight into BRACE. Pressing special again mid-fall cancels it.
- JUNGLE ARENA lighting. Soft shafts of sunlight slant down from the canopy gap at the top right and slowly shimmer, with sharp see-through shadow strips falling between them at the same angle.
- Fighters cast the same simple slanted shadow on JUNGLE ARENA that they do on SNOWY ARENA.
- JUNGLE ARENA's scaffolds cast a sharp slanted shadow just under each top bar.

### Changed
- JUNGLE ARENA's layout was reworked so no scaffold overlaps another. There's now a tower on each side (left lower, right higher) with a smaller tower stacked on each, and a small tower standing on the middle of the main stage. Stacked towers end where they sit instead of running down behind the one below.
- JUNGLE ARENA's light shafts reach all the way down past the stage and fade out gradually instead of stopping short.
- New JUNGLE ARENA preview on map select showing the new layout and lighting.
- Blocking or deflecting LAWNMOWER's EJECT now costs 0.45 shield instead of 0.67, so LONGSWORD no longer always shatters his shield batting it back (he takes about two-thirds of a full shield). The eject's hit damage is unchanged at 0.40.
- JUNGLE ARENA runs smoother. Its scaffold images were trimmed down to just the scaffolds, so the game no longer draws huge empty areas around each tower.
- DESERT ARENA's heat ray has a new look: a wide white core with thin yellow edges, both see-through, instead of a narrow white strip down a wide orange beam.

### Fixed
- LAWNMOWER's EJECT now explodes the moment it reaches the edge of the map instead of sitting there until it runs out of time.

### Removed
- GUNMAN's grenade (CHUCK). The SHOTGUN replaces it.

## 2026-11-14

### Added
- NO DANGERS modifier (yellow). It turns off map dangers (what used to be called map hazards): the SNOWY cannon and the DESERT heat ray. The cannon still shows on the cliff but never fires. Weather isn't affected; that's still WEATHER HAZARDS / NO MERCY.
- A new character select screen. All fighters sit in one large grid at the top, and below it each side has its own card showing the fighter holding their weapon and cycling through their attacks, plus the name, variant, CPU difficulty (for CPUs) and a P1 / P2 / CPU badge.
  - WASD / arrows move, Q / `/` switch variants, E / SHIFT lock in and R / `.` unlock. Controllers use the D-pad, A to lock in, B to unlock and the shoulder buttons for variants. Clicking a fighter picks for P1 (right-click for P2), and each card has a full-width READY / UNREADY button at the bottom, with a P1 / P2 / CPU tab on the card's top edge.
  - When both sides are locked in, a READY TO FIGHT bar slides in. Click it or press E / SHIFT / ENTER to start.
  - On touchscreens each card has its own D-pad with an OK button.
- Press I during a match to pause and open ADVANCED INFO on your fighter. Press I or Esc again to close it and keep playing.
- An info button in the pause menu that opens ADVANCED INFO.
- A FIGHTER INFO row in the settings menu with a VIEW button that opens ADVANCED INFO, on every menu screen and in offline matches. Closing it goes back to settings.
- Press I on the character select screen to open ADVANCED INFO on P1's current fighter and variant.

### Changed
- DESERT ARENA's heat ray comes back 7 seconds after it fades instead of 5, and each burn tick while you're standing in it deals 1% instead of 2%. The afterburn and NO MERCY timing are unchanged.
- LAWNMOWER's PLOW only grinds opponents in a narrow strip straight in front of the mower: they have to be roughly level with it (at most 30px above or 35px below) and close to straight ahead (within about 37 degrees). It can no longer hit people above you.
- HOOKER CROWBARMAN's crowbar now turns to point at the player he's grabbed for the whole grab, instead of only leaning toward them a little.
- ADVANCED INFO isn't on the character select screen anymore. Open it in a match or from the online menu.
- The in-match play, restart, settings, home and info buttons are tinted to match SNOWY ARENA, JUNGLE and INFINITE BRIDGE. DESERT ARENA keeps the original sandy colors. The settings gear on map select and character select switches to the highlighted map's tint right away.

### Fixed
- TRAPPER's net no longer passes through a wall when thrown right next to it. If a wall is in the way when the net leaves his hands, it stops against that wall and drops down on his side.

## 2026-11-13

### Added
- A VIEW MODIFIERS button in online lobbies, next to the modifier count. It opens a scrollable list of every modifier the host picked, with its setting and description. The lobby's mode, arena, modifier count and the button are centered together as a group.
- An ADVANCED INFO panel for fighters, replacing the BASIC VIEW / ADVANCED VIEW toggle. Open it from the character select screen or the online menu. It shows the fighter's name and a big icon, the arrows flip through every fighter and variant, the text scrolls when it's long, and X (or Esc) closes it. The text types itself out when the panel opens.
- Moves that weren't written down are now in each fighter's info: TRAPPER's harpoons and harpoon throw, CHAINSAW's dig and build, LONGSWORD's block, LUMBERER's CHOPPED, GUNMAN's explosive 5th shot, and SIPHONING REPAIR's heal numbers.
- A separate count of players waiting in QUICK 1V1, on the QUICK 1V1 button, in the search screen and in the online status bar.

### Changed
- The online fighter box is slimmer, so the lobby panel next to it is much wider.
- TRAPPER's net can't be blocked or parried anymore, and it traps for 2 seconds instead of 3.
- TRAPPER's net stops at walls (platform sides, steel planks, lodged cannonballs). Hitting one from the side makes it crash straight down; landing on top makes it lie there, and it falls again if that wall goes away.
- MALLET HAMMERMAN's SIPHONING REPAIR heals 5% per strike that misses instead of 7.5%. Strikes that land still heal 25%.
- CHOPPED slows you to 35% speed on the ground and 75% in the air instead of a flat 50%. It still halves your damage.
- GUNMAN's shots, including MINI, hit whoever is first in the line of fire instead of only his main target.
- A cannonball LONGSWORD bats into someone pops off them and arcs down with some of its sideways speed instead of dropping straight down.
- Players who tabbed away still show up in the invite list, marked AWAY, and can be invited.

### Fixed
- Players who left the online menu and came back sometimes didn't show up in the invite list until a refresh.

## 2026-11-12

### Added
- SNOWY ARENA's cannon hazard. A cannon sits on the cliff behind the bridge, and every 15 seconds of a match it picks a random player.
  - A red mark follows that player for 3 seconds while the cannon slowly turns to aim.
  - Then the mark spins fast and jumps ahead to where the cannon predicts the player will be, and a second mark appears where the player was standing. The cannon fires one cannonball at each mark.
  - A cannonball launches anyone in its path for the last 0.2 seconds before it reaches its mark, or anyone it lands on. It launches them hard (it can KO at high damage), then drops through the platforms, still launching anyone it falls on, and lodges in the bridge as a solid, round obstacle for 5 seconds.
  - Blocking a cannonball stops the launch, but it always shatters your shield.
  - Map hazards like the cannon are always on. The WEATHER HAZARDS modifier still controls the blizzard and sandstorm.
  - The cannon doesn't appear on INFINITE BRIDGE.
- DESERT ARENA's heat ray. A wide, blazing ray slams down at an angle toward a random player, then sways a little for 3 seconds (it doesn't follow anyone). The next one comes 5 seconds after it fades.
  - Standing in the ray burns you fast. Once you get out you keep burning a bit longer, for 10% more damage in total.
  - SLATEMAN loves it. While he's burning he glows red and gets hotter: 1.3x damage, 10 more range, a 1.3x faster PLUNGE slide and 1.5x movement speed, but he takes a bit more knockback (his resistance drops by a quarter). It lasts until he stops burning.
- CPUs in online lobbies. The host can press ADD CPU on an open slot to fill it with a CPU on a random fighter (HARD difficulty), and REMOVE to take it back out. One CPU per lobby, and not in 1V1 lobbies.
- NO MERCY modifier (red). Weather hazards never stop, and map hazards get a lot more dangerous: the SNOWY cannon fires twice as often and the DESERT heat ray comes back after just 1 second. It turns on weather by itself, so WEATHER HAZARDS doesn't need to be on too.

### Changed
- LONGSWORD has its own block now.
  - Blocking a melee hit (jabs, tilts, the smack down and so on) knocks the attacker back in a short hop like the smack down and puts them in hitstun instead of freezing them, so a good block sets up a combo.
  - That hitstun lasts up to 1.1 seconds when you block right as the hit lands, dropping to 0.5 seconds the longer you've held block.
  - It deflects projectiles back at whoever threw them: TRAPPER's harpoons, GUNMAN's grenades and LAWNMOWER's eject. GUNMAN's shots get sent back at him too. TRAPPER's net still goes through.
  - He can deflect SNOWY cannonballs too, which shatters his shield. The ball turns the color of the nearest other player and rockets at them 3 times faster.
  - The trade-off: LONGSWORD's shield only has 2/3 the health of a normal block, so hits and holding block wear it down faster. It does refill 1.5 times faster.
  - It has its own parry sound.
  - He raises his sword into his third-hit swing pose while he blocks, and a successful block flashes a sword-shaped cue in his player color instead of the usual shield.
  - CPUs know about it. A LONGSWORD CPU blocks more often, bats projectiles and GUNMAN shots back (more reliably on harder difficulties) and drops its block to punish right after a counter. It holds its block through a GUNMAN's whole round and knows how to bat SNOWY cannonballs away. HARD and VERY HARD CPUs back off instead of swinging into a LONGSWORD's raised block.
- LAWNMOWER's eject hits harder (0.40 instead of 0.25). Blocking it costs a big chunk of shield, enough to break LONGSWORD's shield in one go, even when he deflects it.
- LAWNMOWER's PLOW reaches further (150 instead of 110) and its explosion hits much harder: 0.60 instead of 0.25, with a stronger launch and longer hitstun.
- Blocking LAWNMOWER's PLOW now wrecks it right away. The mower still blows up, but it only pushes the blocker a bit sideways with almost no lift and adds no damage, and LAWNMOWER is stuck with the PULL CORD like after any PLOW explosion.
- The SNOWY cannon launches you less high.
- GUNMAN's normal shots take less off a block (0.05 instead of 0.08), so a block can survive a full round of shots plus the explosion shot.
- After a smack down, specials (neutral and directional) come back 0.15 seconds before normal attacks do.
- The broken-shield mark is now tinted to each player's color (CPU color for CPUs) instead of only red or blue.
- The death ray (the purple KO launch) needs a stronger sideways launch now: at least 1000 speed sideways instead of 800 in any direction. Launches that also send you high up need even more, since those are easier to recover from. Spikes downward don't need extra.

## 2026-11-10

### Added
- A SETTINGS button (the gear) in the top right of every screen. It has MASTER VOLUME, IN GAME VOLUME (sounds during matches) and, on touchscreens, TOUCH CONTROLS to switch between DPAD and THUMBSTICK. Settings are saved on your device.
  - In a match the gear replaces the home icon and opens the pause menu, which now has RESUME, SETTINGS and HOME.
  - Online, the gear opens settings straight away (it sits next to FORFEIT on phones).
  - TOUCH CONTROLS defaults to THUMBSTICK on phones and DPAD on bigger touchscreens.
- Private lobbies. Turn on PRIVATE in CREATE LOBBY and your lobby stays out of BROWSE LOBBIES. Empty slots show INVITE ONLY, and the host gets an INVITE button that lists everyone waiting in the online menu.
  - Invited players get a popup with ACCEPT and DECLINE. It goes away on its own after 30 seconds.
  - Only invited players can join a private lobby.

### Changed
- The score that pops up after a KO now shows each player's lives left in every mode, including 1v1 (it used to show KOs in 1v1).
- Those score numbers are now colored to match each player (gray for CPUs) instead of white.
- The thumbstick only moves you left and right now. Jumping and downslamming use new up and down buttons on the right, laid out as B, up, S on top and ALT, down, A below.
- More offensive names are blocked online: misspellings and letter swaps of slurs and infamous names, hate codes, Diddy and 9/11 jokes, and phrases aimed at someone's race, religion or sexuality (like "ur ___").
- Blocking rewards timing. Block right as a hit lands and the attacker freezes for much longer (up to 0.8 seconds). The longer you've been holding block, the shorter the freeze, down to a small minimum.
- MALLET HAMMERMAN's swing hits harder (0.13 to 0.20 damage) and stuns longer.
- LAWNMOWER's plow does a lot less chip damage, barely dents shields, and no longer builds toward its explosion while you're blocking it.
- Ledge grabbing from anywhere off the map is gone. You need to be near a ledge to grab it again.

## 2026-11-09

### Added
- Online lobbies! The ONLINE screen now opens on three choices: CREATE LOBBY, QUICK 1V1 and BROWSE LOBBIES. Your name moved above your fighter.
  - CREATE LOBBY: name your lobby, click the GAMEMODE box to pick 1v1, 1v1v1, 2v2 or 1v1v1v1, pick a stage from a wheel and turn on modifiers. Your lobby shows up for everyone in BROWSE LOBBIES, and the host presses START once it's full.
  - QUICK 1V1 pairs you with whoever has been waiting the longest, no list needed.
  - Modifiers work online. INFINITE BRIDGE stays local only, and NO VERTICAL KILLZONE and NO HORIZONTAL KILLZONE can't both be on in a lobby, so matches always end.
- 3- and 4-player matches (online only). Everyone gets 3 lives. In 1v1v1 and 1v1v1v1 the last player standing wins; in 2v2 the last team standing wins, and you can't hurt your teammate.
  - Player colors: 1v1v1 is red, green and blue; 1v1v1v1 is red, yellow, green and blue; 2v2 is team red vs team blue.
  - New green and yellow stat backgrounds, with every stat block in a row at the top of the screen.
  - KOs count for whoever hit you last. Knocked-out players disappear and their stat block dims.
  - If someone leaves a 3- or 4-player match, they're knocked out and the match keeps going.
- Every stage has spawns for 4 fighters.
- When modifiers are on, the match now starts by sliding in a card for each one. Modifiers that get cancelled out by another (like SLUGGISH under SUPER SLUGGISH) flash red and get removed.
- INFINITE BRIDGE moved to a new white MISC section at the top of the modifier list.
- A FORFEIT button in the top right corner of online matches on phones and tablets. Tap it twice to leave (it counts as a loss).
- The stage picker in CREATE LOBBY shows a preview picture of each map.
- Your fighter panel in the online menu turns red while you can't change your name or fighter (queued, in a lobby or about to start a match).
- Names of infamous people and hate groups (EPSTEIN, HITLER, DIDDY and others) are now blocked online.

### Changed
- LAWNMOWER's PULL CORD can't cut grass or fire CLIPPINGS anymore, and his clippings drop to 0 as soon as he loses the mower.
- The speed limit for fighters went way up, from 200 blocks per second to over 85 million.
- Ledge grabbing works from anywhere off the map: press attack and you grab the nearest ledge.
- Squash and stretch now move in choppier steps.
- Past 10,000 pixels per second the camera locks onto you so you stay centered.
- Squash and stretch are 1.5x stronger, and afterimages now stretch and squish along with your fighter.
- The in-game home button is smaller and sits a little in from the corner.
- ONLINE and PLAY VS CPU on the main menu are a bit narrower so they line up with the shadow, and the menu buttons slide in twice as fast without the bounce.
- The online menu has its own BACK button for moving between screens. The bottom BACK always takes you to the main menu.
- NEXT and BACK on the map and modifier pages play the normal click sound instead of the wheel sound.
- Hovering over map cards, modifier cards, character icons and phone buttons no longer plays the hover sound.
- Tidied up the online menu: the QUICK 1V1 stage picker is centered and the arrows in CREATE LOBBY no longer touch the edges.

### Fixed
- Name tags and weapons no longer trail behind fighters at very high speeds.
- Fighters can no longer fall through the ground at extreme speeds or on fast diagonal hits.
- INFINITE BRIDGE now shows the map out to about 5.3 million blocks instead of going black at 200,000.
- The pause menu's RESUME and HOME buttons are centered.
- Picking a stage in CREATE LOBBY now plays the wheel sound like it does offline.

## 2026-11-08

### Added
- High-speed crashes. Slam sideways into a wall, plank or another fighter above 12 blocks per second and you squish, bounce back the way you came, and get a short stun. Hitting a floor or ceiling that fast just squishes you. Downslams, directional specials, ledge moves, grabs and SMACK DOWN don't crash.
- Fighters now stretch in the direction they're moving at high speed, building up to full stretch at 20 blocks per second.
- NO GRAVITY + FRICTION, a new purple modifier. Nothing pulls you down and nothing slows you down. Pressing the way you're already going keeps your speed, pressing against it instantly reverses your direction at full speed, and downslam is your only way back to the floor.
- NO VERTICAL KILLZONE and NO HORIZONTAL KILLZONE, two new purple modifiers that remove the kill zones on those sides. The camera follows you past the edge of the map. Turn both on and nobody can be KO'd. Click COLLISION on the card to turn those edges into solid walls that stop anything going past them.
- CUSTOM DAMAGE S, A and R, new modifiers that multiply all damage. Click the box on the card to change the amount; it loops back after the max.
  - CUSTOM DAMAGE S (purple): 5x to 50x in steps of 5x.
  - CUSTOM DAMAGE A (red): 1x to 10x in steps of 1x.
  - CUSTOM DAMAGE R (yellow): 0.1x to 1x in steps of 0.1x.
- CUSTOM SPEED S, A and R, new modifiers that add movement speed, using the same click box.
  - CUSTOM SPEED S (purple): +500% to +5000% in steps of 500%.
  - CUSTOM SPEED A (red): +50% to +500% in steps of 50%.
  - CUSTOM SPEED R (yellow): +10% to +100% in steps of 10%.

### Changed
- HYPERACTIVE is now called FAST.
- Speedometers on INFINITE BRIDGE now show your real speed. TOP and BEST ignore the moment of hit freeze, where the old reading could show thousands of blocks per second you never actually moved at. Best speeds start over from 0, and best distances are kept.

### Removed
- The old 150% speed FAST modifier. CUSTOM SPEED A and R cover it now.

### Fixed
- The camera keeps up at extreme speeds, so you no longer vanish off screen at around 100 blocks per second.

## 2026-11-05

### Added
- INFINITE BRIDGE, a new modifier. Turn it on and the match takes place on a snowy bridge that never ends, with no platforms and no side blast zones, made for seeing how fast every fighter can go.
  - Speedometers for both fighters in blocks per second (1 block = one fighter wide), with top speed, average speed, distance traveled and your saved best per fighter. RESET RUN starts a fresh run.
  - Distance signs on the bridge every 50 blocks.
  - The camera follows P1 from the start; press V or click VIEW to switch between P1, P2 and both.

### Changed
- Map select got a redesign: maps are now a vertical card wheel with wide cards (scroll, arrow keys or W/S to browse), and modifiers moved to their own page. NEXT swipes down to the modifiers, BACK swipes back up. The faded background behind map select, modifiers and character select now shows the map you picked.
- Modifiers are bigger and easier to read, sorted from most to least chaotic and colored by how chaotic they are: purple, red, orange, then yellow.
- MAP HAZARDS is now called WEATHER HAZARDS.
- You can't be hit while falling back in after a KO, or for a moment after you land.
- Fighters who can't be hit, or who are immune to nets, now flash so you can tell.
- TRAPPER moves 1.8x faster while their net has someone trapped, but hitting a netted fighter breaks the net.
- SMACK DOWN: you can't use specials until the victim's stun is over, same as attacks.
- SMACK DOWN can be blocked during its pull-in, so you have a moment to react instead of needing block up beforehand.
- LAWNMOWER's PULL CORD wait is 8 seconds (up from 6).

### Fixed
- Closed a stunlock with TRAPPER's net and SMACK DOWN: a thrown net that hits someone who's already stunned just knocks them back instead of netting them, and you get 1 second of net immunity after being freed.
- NO ABILITY COOLDOWNS now also applies to CHAINSAW's burnout after its saw explodes and LAWNMOWER's PULL CORD wait and remount delay. Those two keep a short 0.5 second cooldown, since their grinders hold you in place and could otherwise stunlock (or freeze their own user) forever.
- LAWNMOWER's plow now damages walls like CHAINSAW does: it chews through steel walls and wrecks wooden planks instantly.

## 2026-11-04

### Added
- LAWNMOWER, a new SCYTHEMAN variant built for ramming. His mower can be used three ways:
  - Attack: PLOW. Push the mower into your opponent to grind them down. After about 2 seconds of contact it explodes.
  - ALT: RIDE. Hop on for a big speed boost. Driving into someone bumps them up and away, but you can't attack while riding, and getting hit knocks you off.
  - Double-tap a direction: EJECT. The mower launches by itself, speeds up to cross the whole screen in about half a second, flies straight through the air and explodes on whatever it hits, harder than PLOW.
  - After the mower blows up, LAWNMOWER is stuck with a PULL CORD for 8 seconds: a long-reach shove with strong fixed knockback to keep people off you. Cutting grass shortens the wait.
  - Triple jump: jump a third time in the air by ditching the mower. It crashes down and explodes on whatever it hits (or when it falls off the map), and the PULL CORD starts.
  - Neutral special: CLIPPINGS. Every grass you cut gives you 3 clippings (up to 45); spray them back as chip damage. Each hit slows your opponent to about a third of their speed and stops them from double jumping for 1.2 seconds. Hold the button to keep spraying.
  - Cutting grass also gives a short speed burst while riding. Unlike LANDSCAPER, cutting grass doesn't make him harder to launch.

### Changed
- CHAINSAW AXEMAN collects wood twice as fast while digging.

### Fixed
- Getting hit by push attacks and several other moves no longer leaves you sliding across the floor once the hit wears off.
- The changelog and modifier lists should no longer flash white or flicker on some devices while scrolling.
- CPUs now actually get their speed boosts, like riding LAWNMOWER's mower or SLATEMAN's SLIDE. They were always moving at normal speed.
- Fixed fighters sometimes floating in mid-air and walking on nothing, usually after getting hit while hanging on a ledge or while grabbed.

## 2026-11-03

### Added
- BLOCK, a new move for every fighter. Hold R (P1) or Period (P2), LB/RB on a controller, or the new B button on phones. A shield in your player color (red for P1, blue for P2, grey for the CPU) surrounds you and stops all damage and knockback. Every hit it stops flashes a big shield and makes a block sound. It shrinks while you hold it and shrinks more with every hit it takes (bigger hits take more, but no single hit takes more than half of it); let go and it grows back. If it runs out, it breaks and you're stunned for 1.5 seconds, with a cracked shield (in your player color) over your fighter. You can't move or attack while blocking. Blocking an attack gives you a quick opening: a melee attacker freezes for 150 ms and has to wait an extra 150 ms before attacking again, and a blocked dash attack (LUNGE, CLEAVE and the like) stops trying to hit. CPUs on NORMAL, HARD and VERY HARD block sometimes too. VERY HARD also sees attacks coming: it blocks the moment you start a special, guards when your special is ready and it's in range, braces for the third hit of a combo, and blocks right after getting SMACKED DOWN so you can't keep it going. Instead of blocking GUNMAN's MINI or FISHERMAN's hook and net, HARD and VERY HARD CPUs jump out of the way.
- SMACK DOWN, a new move for every fighter. Tap down on the ground with your opponent close by (in the air or on the ground) to grab them and slam them into the floor. It does 3% and leaves them flattened and floating up and away from you for about a second. You need a moment to recover after slamming, so chase them down for the follow-up.
- LEDGE GRAB, a new move for every fighter. When you're off the stage, press attack near a platform's edge to grab on. You can still be hit while hanging, which knocks you off. Press any button except down (or wait 1.5 seconds) to pull yourself up and dash forward, shoving anyone guarding the edge out of the way. The climb and the dash can't be interrupted. Press down to let go. You get one grab per jump.

### Changed
- The DEATH RAY needs a faster launch to fire (at least 800 speed instead of 400), so slow or short hits at 200%+ no longer trigger it.
- HARD and VERY HARD CPUs now get out of the way of GUNMAN's MINI: they jump out of its line of fire or move to a platform on a different level, and they break away right after getting stunned by it instead of letting GUNMAN follow up.
- GRUELING SLAM pins an airborne target for 2 seconds instead of 3.
- MALLET's swing reaches a bit further (100 → 110).
- SLEDGEHAMMER: the QUICKSLAM follow-up jump now tracks your target while you're flying at them, so it stops whiffing when they're launched high.
- HAMMERMAN CPUs play smarter: MALLET heals from a safe distance or behind its walls, both variants put up walls to block you off (and at the ledge to stop your recovery), SLEDGEHAMMER does the QUICKSLAM follow-up, and both time their swings around their windup instead of swinging at point-blank and getting interrupted. Every CPU now knows how to deal with a wall in its way: hold behind its own, smash it, or jump over it.
- New CPU difficulty: VERY HARD. It's the old HARD CPU at full strength, using BLOCK, SMACK DOWN, LEDGE GRAB and edgeguarding. HARD is now a step below it: same speed and it blocks just as often, but it doesn't use SMACK DOWN or LEDGE GRAB, and it doesn't chase you off the stage.
- Heavy (100%+) and violent (150%+) launches now freeze the game for a split second on hit, like the death ray does, so big hits land harder. Violent ones freeze a bit longer.
- Online: the one-match-at-a-time limit is now per device instead of per internet connection, so people on the same wifi can host and play each other again. You still can't be in two matches at once from two tabs on the same device.
- Online quick chat: up to 3 messages can be on screen at once, stacked above your fighter. You can send 4 messages every 12 seconds.

### Fixed
- Big downward hits (like GRUELING SLAM, or spikes at high damage) no longer make fighters fall through platforms.
- TRAPPER: netted fighters can no longer be shoved around by walking into them, and they don't slide across the floor while stuck in the net.

## 2026-11-02

### Added
- A thumbstick for phones, replacing the four arrow buttons in online and vs CPU matches. Attack and special stay where they were.
- Quick chat keybinds. Open the chat menu, hover any phrase and press a number (0-9) to bind it. Press that number during a match to send the phrase instantly. Your bound key shows next to the phrase in your own menu (your opponent only sees the message). Pressing the same number on a bound phrase unbinds it. Binds are saved in your browser.

### Changed
- GUNMAN's variant GRUNT is now called CRAZER.
- Online: only one player per connection (IP address) can host or play a match at a time.
- Online: players whose tab isn't focused no longer count as WAITING. They still count as online.
- Online: the server uses about a third less memory per match.
- The name filter blocks one more word.
- Getting launched now follows a slight upward curve while you're in hitstun instead of a straight line.
- GUNMAN: MINI does 0.7% per bullet, and GUNMAN falls very slowly while his bullets are landing. CHUCK launches much harder, adds 300 ms of hitstun, and can be thrown again twice as fast after it explodes.

### Fixed
- The downslam afterimage and squash now stop the moment you attack, get hit or get frozen.
- SLEDGEHAMMER can no longer attack through his own thick steel wall.

### Removed
- LAN play. Online now always goes through the public server, and `npm run lan` is gone.

## 2026-11-01

### Changed
- Online matches play back much smoother. Your game now keeps a tiny buffer of what the server sends and plays it at a steady pace, so small network hiccups no longer show up as microfreezes followed by everything jumping ahead. The buffer adapts to your connection: about 33 ms on a good one, up to 100 ms on a shaky one. Each online match also logs a short network report to the browser console when it ends.
- Online matches also use a new fast connection (WebRTC) next to the old one. If a bit of data gets lost on the way, the game skips it and keeps going instead of freezing until it's sent again, and the old connection fills in anything missed a moment later. Your button presses go both ways too. On the public server this traffic goes through Cloudflare's relay, so nobody sees anyone else's IP address. If the fast connection can't be set up, the game quietly uses the old one like before.
- The game uses less memory, so it runs better on phones and older computers. The sandstorm wind and AXEMAN's chainsaw are now short seamless loops instead of long recordings, and sounds that were saved in stereo but sounded the same in both ears are now mono. That's about 22 MB less RAM and a smaller download, with no difference you can hear.
- The online name filter now catches names that swap the first letters of two words to sneak a bad word in, and it no longer blocks normal words like DICKENS, COCKTAIL or PEACOCK.

### Fixed
- Leaving an online match for the main menu now disconnects you from the server, so you no longer show up in the online player count.

### Removed
- FISHERMAN's match intro. He still downslams onto his spawn like everyone else. The intro didn't look good and its animation alone took about 28 MB of memory.

## 2026-10-31

### Added
- Fighters now downslam onto their spawn points at the start of a match, crashing straight through any platforms in the way. Their intro plays once they land.
- SCYTHEMAN:
  - DIR SPECIAL: GRUELING SLAM (replaces MOW). A giant white scythe starts upright over his head and whips down in front of him in a quick swing, blade tip first, with its own slam sound. A hit adds 20% KB and pins the opponent to the ground for 1 second. If they're in the air, they're slammed down much faster than a downslam first, then pinned where they land for 3 seconds. Hitting a pinned opponent frees them, and the cooldown only starts once the pin ends.
  - A blue resistance shield flashes on him whenever his grass cuts go up, getting bluer as he gets closer to max resistance.
- CPU difficulty: EASY, NORMAL or HARD, picked above the CPU's box on character select (one for each CPU in SIMULATION). Lower difficulties react slower, pass on some openings, swing less often, and skip edgeguarding, downslams and dodging specials. HARD is the same bot as before and is the default.

### Changed
- You can change which way each hit of a combo launches again, including the combo ender and tilts after a jab.
- SLATEMAN's PLUNGE is now called SLIDE and was reworked with a new animation: his arm twists around, draws a dagger, then puts it away. The whole SLIDE lasts about 3.5 seconds.
  - SLIDE no longer carries him forward on its own. Hold left or right to move, and while the dagger is out that speed is multiplied by 1.5.
  - The dagger only hits (and applies PLUNGED) while it's out. The boost stops once he starts putting it away.
  - Drawing the dagger and putting it away each work like a tilt: a small slash that knocks away anyone right in front of him.
  - He can't attack, tilt or use another special until the SLIDE ends, and his normal arm is hidden during it.
- SCYTHEMAN's NEUTRAL SPECIAL SOW is back. Each toss throws 7 seeds instead of 3, with only a short delay between tosses, and every seed that lands on the ground or a platform grows grass there.
- SCYTHEMAN's grass cuts make him harder to launch (1% more knockback resistance per cut, so 100 cuts means double resistance) instead of making his hits stronger.
- SCYTHEMAN's grass only grows on the ground and platforms.
- SLATEMAN's rock cracks with a rock-break sound every time he reaches a new phase.
- Picking a name that isn't allowed no longer flashes a message on the lobby screen. The name box stays open, shakes, turns red and tells you the name isn't allowed.
- SIMULATION: both CPUs are grey in the match (name tags, KB boxes, ability meters, KO blasts and the results screen). On character select, CPU 1's select box, arrow buttons and ready button are black and CPU 2's are white so you can tell them apart.

### Fixed
- Mobile touch controls could stop responding mid-match until you switched tabs. Touches the browser lost track of are now cleared automatically.
- Sliding your thumb off a touch button dropped the input. The button now stays held until you lift your finger, and sliding onto another button switches to it.
- A fighter could permanently lose the ability to attack if one of their hits landed (a projectile, special or delayed swing) right after a jab. Fighters also can't stay locked out of attacking for more than 3 seconds while they aren't stunned or frozen.
- Push attacks (attacking while moving) could fire the DEATH RAY. They can't anymore.
- SLATEMAN stayed fragile after losing a stock. His first phase now always has 2 knockback resistance, so he's back to full toughness every time his KB resets.
- SLATEMAN's arms stuck out to the side of his body when he faced up or down. They now come straight out of him like they do when he faces sideways.
- Online names could sneak bad words past the filter by swapping a vowel for any number, symbol, dot or space (F7CK, SH8T, F*CK, F.CK) by leaving the vowel out (FCK, SHT), or by spelling a vowel the way it sounds (FUHCK, FOCK, and "-IR" or "-UR" endings). All of these are blocked now.
- AXEMAN's CLEAVE could hit twice in one dash.
- SWORDMAN's LUNGE and QUICKSTEP damaged a wall over and over in one dash when the opponent was right behind it, shredding through walls. A dash now damages a wall only once.
- The CPU's ability meter turned blue as soon as the match started instead of staying grey.
- GUNMAN CPU tried to aim its minigun up and down, even though the minigun only fires sideways. It now only starts the minigun when the opponent is level with it, and it stops standing under or over the opponent while the minigun is firing.
- Grass is cut by any basic attack or tilt swing, grown or not, and the opponent can clear it too. Only grass cut by the SCYTHEMAN who grew it counts toward his grass cuts.
- Character select descriptions: SCYTHEMAN's now explains SOW and that his grass grows as he walks, and GUNMAN's said MINI had a 10 second cooldown (it has the same cooldown as everyone else).

### Removed
- SCYTHEMAN's MOW. It's gone completely, not moved to another button.

## 2026-10-30

### Fixed
- Fighters could hit back in the same moment they got hit. Two fighters (bots especially) could keep stunning each other forever with basic attacks.
- Getting hit could sometimes end your stun too early, letting you break out of a 3-hit combo.
- Specials with a delayed hit (like SLATEMAN's PLUNGE and SLEDGEHAMMER's QUICKSLAM follow-up) still hit even after you got stunned during them. Now getting hit cancels them.
- P1 could fall through the floor at the start of a match on DESERT ARENA. Every map's spawn points are now just above the floor.
- Online names: letters from other alphabets, accents and symbols are turned into plain letters or removed, and the name filter catches numbers or symbols used in place of letters, repeated letters, and bad words hidden inside longer names.

## 2026-10-29

### Added
- TRAPPER FISHERMAN:
  - Stabs with a harpoon. When a stab lands, the harpoon stays stuck in the opponent and fades away after 5 seconds.
  - Carries 3 harpoons: one in hand and the rest on his back. Every harpoon left in an opponent or thrown uses one up, and he gets one back every 3 seconds. With none left he fights with his fists: shorter reach, and the third hit is a weak shove with fixed knockback instead of a pin.
  - The third hit doesn't launch. It pins the opponent to the floor and stuns them for 1 second. In the air, it slams them down faster than a downslam.
  - NEUTRAL SPECIAL: HARPOON THROW. Throws a harpoon like a javelin that sinks slowly and has strong, fixed knockback that doesn't grow with KB. One throw every 0.5 seconds.
  - DIR SPECIAL: THROW NET. It stuns for 3 seconds, whether it hits the opponent directly or they walk into a net lying on the ground. Caught opponents are NETTED. Only one net per player.

### Changed
- SLATEMAN has new, more detailed arms. He punches with one fist, then the other, and the third hit is a big overhead slam.
- SLATEMAN starts a bit slower than everyone else and speeds up as he takes KB (normal speed at 50%, much faster past 100%).
- SLATEMAN's PLUNGE carries him forward at normal speed on its own. Holding left or right during it adds his KB-boosted speed on top, so it gets faster the more hurt he is.
- SLEDGEHAMMER's QUICKSLAM follow-up always spikes toward the side you quickslammed, and its stun no longer grows with KB.
- ANGLER and MALLET have real tilts now instead of repeating their basic attack.
- Combo enders always keep the full recovery, so fighters with fast attacks can't mash straight into the next combo.
- Red VIOLENT launches start at 150% KB instead of 200%. At 200% and up, launches fire a purple DEATH RAY.

### Fixed
- SLATEMAN's speed boost and damage drop from taking KB never actually kicked in.
- Attacks can't land during the death ray freeze.
- Pulls and explosions no longer trigger the death ray.

## 2026-10-22

### Changed
- FISHERMAN REWORK:
  - FISHERMAN has arms now and has been redesigned.
  - Thinner fishing line.
  - The hook isn't absurdly huge anymore. Instead it snaps to a player in its hit range, and its line is more curved.
  - Intro animation (spinning his rod).
  - If the hook is falling below the platform it's hooking onto, it temporarily curves upward a bit.
  - The line now reels in instead of instantly disappearing.
  - Reeling/pulling it in has its own quick animation (lifting the rod up).
  - In general, the ability is much more concise and easier to use.
  - Faster attack speed (not as fast as DAGGER though).

### Added
- Attempt to add better game effects and a menu intro animation:
  - Hits spray tiny white particles from the side of the fighter that got hit.
  - At 100% KB and up, getting launched leaves a white ghost trail and a smoke trail, and shakes the screen.
  - At 200% KB and up it gets violent: a red ghost trail, a red smoke trail and a severe screen shake.
  - Fighters at 100% KB or more pulse red.
  - Dust puffs on hard landings and double jumps.
  - KOs fire a beam in the scorer's color back into the arena from where the fighter went out.
  - Respawning fighters flash in and blink.
  - Winning shows a GAME! screen, then a results panel that drops in and types out KOs, max KB and damage dealt for both players. The restart and home buttons are shorter and drop in too.
  - The main menu slides in from the sides.
  - Fonts and player colors are the same across the game, lobby and online screens.

### Removed
- The old impact sprites on hits.
- Unused finisher code.

## 2026-10-18

### Changed
- MALLET HAMMERMAN has been redesigned: more detailed animations and an intro animation.
- LONGSWORD SWORDMAN has been redesigned: more detailed animations and an intro animation.

## 2026-10-14

### Changed
- ONLINE lobby now lists open matches (host name, fighter, map, 1/2) instead of a blind queue. Host a match on your map or JOIN one from the list.
- Changing your online name now uses a proper text box instead of a browser popup.

## 2026-10-13

### Added
- ONLINE mode (LAN only for now): 1v1 queue on a local server (`npm run lan`). Matches run on the server, players only send inputs.
- Shared input system (`input.js`): keyboard, touch, controller and network inputs all go through the same path.

## 2026-10-05

### Added
- Axeman's CHAINSAW variant has a special now, and build mode.
- Special ability is revamped for gunman.
- DAGGER for Swordman.

## 2026-10-15
- The jungle map + Keybind switch

### Added 

### Planned (most to least priority)
- Mobile thumbstick for multiplayer
- TRAPPER fisherman
- SLATEMAN rework
- LAWNMOWER for scytheman

# History before the changelog

These notes were written later from the game's history, so some smaller changes might be missing and the dates are when the changes landed.

# ALPHA

## 2026-10-10

### NEUTRAL SPECIALS + CONTROLLERS
- CONTROLLER SUPPORT: You can play with a controller now, and use it to get around the menus too.
- NEUTRAL SPECIALS: Neutral specials are on the way for every fighter. GUNMAN goes first with a grenade throw, and CHAINSAW can quickly build a plank while airborne. GUNMAN's grenade got toned down a day later.
- FISHERMAN'S HOOK: The hook's lag is patched, and it can grapple onto platforms now.
- SMOOTHER SCREENS: Screens fade into each other now instead of cutting straight over.

## 2026-10-06

### CHAINSAW AXEMAN
- CHAINSAW: AXEMAN's CHAINSAW variant is playable. Cut wood with it, fill up the wood meter and build planks out of it. Planks can be built anywhere now, not just on top of platforms.
- ANOTHER GUN: GUNMAN's special is revamped into ANOTHER GUN.

## 2026-10-05

### GUNMAN
- GUNMAN: GUNMAN joins the roster with the STANDARD ISSUE variant. Modern conflicts need modern solutions, just use a gun.
- VARIANT PICKING: Character select shows each fighter's variants now, with bigger buttons so they're easier to pick.
- BALANCE: SLEDGEHAMMER hits harder, and SLATEMAN's resistance was adjusted.

## 2026-10-04

### SLEDGEHAMMER
- SLEDGEHAMMER: The first working variant is here: SLEDGEHAMMER for HAMMERMAN. He's a heavy hitter with slower attacks and movement, but killer damage. His special is QUICKSLAM, a slam that sends them flying up. Try jumping right after using it.

## 2026-10-01

### ALPHA BEGINS
- ALPHA: BLOCK BATTLE is officially in alpha. A lot of cleanup happened behind the scenes to get ready for new fighters and variants.
- STORMS: Weather storms have their own sound now.
- BALANCE: MOW reaches further, and attacks reach less far straight up unless you're actually facing up.

# PRE-ALPHA

## 2026-09-29

### MEGA PATCH
- ABOUT PRE-ALPHA: These notes were written later from the game's history, so some smaller changes might be missing and the dates are when the changes landed.
- SCYTHEMAN REWORK: SCYTHEMAN grows grass now, and every cut makes his hits stronger. MOW is a quick swipe through the grass that hits twice as hard inside a patch.
- DOWNSLAM: Press down in the air to slam into the ground and hit anyone close to where you land.
- HIT FREEZE: Big hits freeze the action for a split second so you can feel them land.
- SOUNDS AND BOTS: New sound effects all over, and the bots got smarter. You can also pick a random map now.

## 2026-09-10

### NEW DOMAIN
- NEW DOMAIN: BLOCK BATTLE has its own domain now: https://blockbattle.gamer.gd. It used to live at arvin2a.github.io/BlockBattle, and links to the new one show a proper embed on Discord.
- WEATHER: Two new modifiers bring weather into the match: a sandstorm and a blizzard.
- AUDIO FIXES: Sound works properly in the browser now, after a few rounds of fixes.

## 2026-09-09

### SUPER BIG UPDATE
- CROWBARMAN: CROWBARMAN joins the roster. His special is GRAB: hold them in place for 3 seconds, then press attack again to fling them. It has a stupidly long range.
- SNOWY AND MAP SELECT: There's a map select screen now, and the first new map with it: SNOWY.
- MODIFIERS: Matches can have modifiers: SUDDEN DEATH, DOUBLE DAMAGE, HYPERACTIVE, SLUGGISH and FAST.
- READY AND HOME: Character select has a READY bar, and there's a button to go back home from a match.

## 2026-06-27

### SNAPSHOT
- NEW SCREENS: The home screen, character select and the match itself were split into their own screens, which makes them faster and easier to add to.
- SMARTER BOTS: The bots were rebuilt and play a lot better.
- AXEMAN CHARGE POSE: AXEMAN has a new pose for charging up his swing.

## 2026-06-12

### BOTS
- PLAY VS CPU: You can fight a bot now with PLAY VS CPU. Over the next few days bots got patched so they can't be cheesed as easily.
- VISUALS: A new game font, and a fade over the home screen so the buttons stand out.
- BALANCE AND FIXES: AXEMAN's CLEAVE is more accurate, side specials are faster and land more reliably, and the stage edges were adjusted.

## 2026-06-08

### MOBILE + TILTS
- MOBILE CONTROLS: Mobile is back, with on-screen buttons for both players, and you can switch between touch and keyboard.
- TILTS AND LIGHT ATTACKS: Tilt attacks have a cooldown, and the controls screen explains tilts and light attacks.
- BALANCE AND FIXES: HAMMERMAN does more damage, the ground has a thicker hitbox so you don't fall through it, and double jumping was fixed for both players.

## 2026-06-01

### NEW HOME SCREEN
- NEW HOME SCREEN: The home screen got redrawn into the one you know now.
- BALANCE: SLATEMAN reaches further and his last PLUNGE hit is stronger, tilts launch further, and HAMMERMAN's heal only works when he lands a hit.
- FIXES: Getting knocked out resets your KB, and SLATEMAN's PLUNGE doesn't lag the game anymore. PLUNGED fighters have a new aura.

# INDEV

## 2026-05-31

### MAJOR TEST RELEASE
- ABOUT INDEV: These notes were written later from the game's history, so some smaller changes might be missing and the dates are when the changes landed.
- SLATEMAN: SLATEMAN joins the roster. He starts with extra resistance, and the more damage he takes the faster he gets, but the less damage he deals. His special is PLUNGE: it makes them take 100% more knockback from the next hits for 2.5 seconds.
- TILT ATTACKS: Tilt attacks are in, so tapping a direction then attacking does a different swing.

## 2026-05-26

### MOBILE TEST
- MOBILE: Mobile support was tried out for a few days, then turned off again until it was ready.
- BALANCE: SCYTHEMAN got toned down, FISHERMAN's hook got bigger, and hitstun lasts longer the more KB someone has.

## 2026-05-23

### SCYTHEMAN + HAMMERMAN
- SCYTHEMAN: SCYTHEMAN joins the roster. His special is MOW: throw a bigger scythe like a boomerang that stuns them.
- HAMMERMAN: HAMMERMAN joins the roster. Every hit is a knockback attack, and his special SIPHONING REPAIR lets out 3 strikes that siphon KB from them.
- COUNTDOWN AND POLISH: Matches start with a countdown, the stage has an extra platform, and character select was reworked with an arena preview and key guides for both players.

## 2026-05-20

### CHARACTER SELECT + FISHERMAN
- CHARACTER SELECT: There's a character select screen now, so you aren't stuck with the same two fighters.
- FISHERMAN: FISHERMAN joins the roster, using his fishing rod as a whip. His special is GRAPPLE: throw the hook far for a chance to reel them in.

## 2026-05-11

### CAMERA + MAP REWORK
- DYNAMIC CAMERA: The camera follows the fight now, zooming and moving to keep both fighters in view.
- MAP REWORK: The stage was reworked, the ring-out edges were pushed further out, and there's a restart button.
- BALANCE AND FIXES: AXEMAN got buffed, side specials can't hit more than once per use, and LUNGE was fixed.

## 2026-05-07

### HOME SCREEN
- HOME SCREEN: The game has its first home screen.
- MORE MOVES: Double jumps, a push attack, a super swing and a third combo hit.
- KB DISPLAY: KB shows as a percentage with one decimal, and the winner gets a banner.

## 2026-05-01

### FIRST BUILD
- THE BEGINNING: BLOCK BATTLE starts here: a stage with ground and platforms, and two fighters, SWORDMAN and AXEMAN, swinging at each other. Each fighter's KB shows in a box at the top of the screen.
