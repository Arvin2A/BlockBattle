// BlockBattle — Copyright (C) 2026 Arvin Zaman
// Original source: https://github.com/Arvin2A/BlockBattle
// Licensed under the GNU GPL v3 only. See LICENSE.

import { preloadGlassTextures, preloadGoldTextures } from '../../combat/skins.js';
import { preloadImpactTextures } from '../../combat/impacts.js';
import { ACHIEVEMENTS, MASTERY_ICON_FILES, UPCOMING_ACHIEVEMENTS } from '../../achievements.js';

export function preloadAchievementsButton() {
    this.load.image('achievementsButton', 'assets/ui/buttons/achievementsButton.png');
}

export function preloadAchievementIcons() {
    preloadAchievementsButton.call(this);
    ['BlockHead', 'BotMasterI', 'BotMasterII', 'BotMasterIII', 'BotMasterIV']
        .forEach(name => this.load.image(`achievement_${name}`, `assets/achievements/achievement_${name}.png`));
    MASTERY_ICON_FILES.forEach(({ key, path }) => this.load.image(key, path));
    [...ACHIEVEMENTS, ...UPCOMING_ACHIEVEMENTS]
        .filter(achievement => achievement.iconPath)
        .forEach(({ icon, iconPath }) => this.load.image(icon, iconPath));
    preloadCharacterIcons.call(this);
}

export function preloadMenu() {
    this.load.image('menuBackground', 'assets/menu/Homescreen.png');
    preloadAchievementsButton.call(this);
    this.load.image('settingsBtn', 'assets/ui/buttons/settingsBtn.png');
    this.load.image('pressedSettingsBtn', 'assets/ui/buttons/pressedSettingsBtn.png');
    this.load.image('uifade', 'assets/menu/uifade.png');
    this.load.image('chatSymbol', 'assets/menu/chatsymbol.png');
    this.load.image('notificationSymbol', 'assets/menu/notificationsymbol.png');
    this.load.audio('hover', 'audio/hover.wav');
    this.load.audio('buttonhover', 'audio/buttonhover.wav');
    this.load.audio('deny', 'audio/deny.wav');
    this.load.audio('hover2', 'audio/hover2.wav');
    preloadCharacterIcons.call(this);
}

export function preloadMapSelection() {
    this.load.image('desertpreview', 'assets/menu/arenapreview.png');
    this.load.image('snowypreview', 'assets/menu/snowy_preview.png');
    this.load.image('randompreview', 'assets/menu/random_preview.png');
    this.load.image('jungle_preview', 'assets/menu/jungle_preview.png');
    this.load.audio('hover', 'audio/hover.wav');
    this.load.audio('buttonhover', 'audio/buttonhover.wav');
    this.load.audio('hover2', 'audio/hover2.wav');
    this.load.audio('revolveselect', 'audio/revolveselect.wav');
    preloadCharacterIcons.call(this);
    preloadGreySettingsButton.call(this);
    preloadAchievementsButton.call(this);
}

export function preloadGreySettingsButton() {
    this.load.image('settingsBtnGrey', 'assets/ui/buttons/settingsBtnGrey.png');
    this.load.image('pressedSettingsBtnGrey', 'assets/ui/buttons/pressedSettingsBtnGrey.png');
    this.load.image('achievementsButtonGrey', 'assets/ui/buttons/achievementsButtonGrey.png');
}

export function preloadCharacterSelection() {
    this.load.image('desertpreview', 'assets/menu/arenapreview.png');
    this.load.image('snowypreview', 'assets/menu/snowy_preview.png');
    this.load.image('randompreview', 'assets/menu/random_preview.png');
    this.load.image('jungle_preview', 'assets/menu/jungle_preview.png');
    this.load.image('selectedoverlay', 'assets/menu/selectedOverlay.png');
    this.load.image('ready', 'assets/menu/READY.png');
    preloadGreySettingsButton.call(this);
    preloadAchievementsButton.call(this);
    this.load.audio('hover', 'audio/hover.wav');
    this.load.audio('buttonhover', 'audio/buttonhover.wav');
    this.load.audio('deny', 'audio/deny.wav');
    this.load.audio('hover2', 'audio/hover2.wav');


    preloadCharacterIcons.call(this);
    preloadFighterSprites.call(this);
}

export function preload() {

    //dont be fooled i didn't ai this, i did use it to reorganize my preload

    // =====================================================
    // PLUGINS
    // =====================================================

    /*this.load.scenePlugin(
        'rexUI', 
        'https://githubusercontent.com', 
        'rexUI', 
        'rexUI'
    );*/

    //this.load.scenePlugin('rexuiplugin', 'https://raw.githubusercontent.com/rexrainbow/phaser3-rex-notes/master/dist/rexuiplugin.min.js', 'rexUI', 'rexUI');

   
    // =====================================================
    // MENU
    // =====================================================

    this.load.image('menuBackground', 'assets/menu/Homescreen.png');
    this.load.image('uifade', 'assets/menu/uifade.png');
    
    this.load.audio('hover', 'audio/hover.wav');
    this.load.audio('buttonhover', 'audio/buttonhover.wav');
    this.load.audio('deny', 'audio/deny.wav');
    this.load.audio('hover2', 'audio/hover2.wav');

    //map preview images
    this.load.image('desertpreview', 'assets/menu/arenapreview.png');
    this.load.image('snowypreview', 'assets/menu/snowy_preview.png');
    this.load.image('randompreview', 'assets/menu/random_preview.png');

    // =====================================================
    // MAP / STAGE
    // =====================================================

    this.load.image('background', 'assets/maps/desert/background_one.png');

    this.load.image('betterground', 'assets/maps/desert/betterground.png');

    this.load.image('platform', 'assets/maps/desert/platform.png');
    this.load.image('platform1', 'assets/maps/desert/platform1.png');

    this.load.image('groundhitbox', 'assets/maps/groundhitbox.png');
    this.load.image('thickgroundhitbox', 'assets/maps/groundhitbox2.png');

    this.load.image('snowy_background', 'assets/maps/snowy/snowy_background.png');
    this.load.image('snowy_betterground', 'assets/maps/snowy/snowy_betterground.png');
    this.load.image('cannon_headless', 'assets/maps/snowy/cannon_headless.png');
    this.load.spritesheet('snowycannonshothead', 'assets/maps/snowy/snowycannonshothead.png', { frameWidth: 100, frameHeight: 100 });
    this.load.image('dangermark', 'assets/maps/snowy/dangermark.png');
    this.load.image('cannonball_impact', 'assets/maps/snowy/cannonball_impact.png');
    this.load.image('mudpillar', 'assets/maps/jungle/mudpillar.png');
    this.load.spritesheet('flytraphead', 'assets/maps/jungle/flytraphead.png', { frameWidth: 30, frameHeight: 30 });
    
    this.load.image('snowplatform1', 'assets/maps/snowy/snowplatform1.png');
    this.load.image('snowplatform2', 'assets/maps/snowy/snowplatform2.png');

    this.load.image('jungle_background', 'assets/maps/jungle/jungle_background.png');
    this.load.image('jungle_betterground', 'assets/maps/jungle/jungle_betterground.png');
    this.load.image('jungle_platform', 'assets/maps/jungle/jungle_platform.png');
    this.load.image('jungle_ray', 'assets/maps/jungle/jungle_ray.png');

    this.load.image('jungle_preview', 'assets/menu/jungle_preview.png');

    


    // =====================================================
    // UI
    // =====================================================

    this.load.image('redstat', 'assets/hud/KBstatBG1.png');
    this.load.image('bluestat', 'assets/hud/KBstatBG2.png');
    this.load.image('greenstat', 'assets/hud/KBstatBG3.png');
    this.load.image('yellowstat', 'assets/hud/KBstatBG4.png');
    this.load.image('botstat', 'assets/hud/KBstatBGBOT.png');


    this.load.image('p1guide', 'assets/hud/p1guide.png');
    this.load.image('p2guide', 'assets/hud/p2guide.png');

    this.load.image('winbar', 'assets/hud/WINbar.png');

    this.load.image('restartBtn', 'assets/ui/buttons/restartBtn.png');
    this.load.image('restartBtnPressed', 'assets/ui/buttons/pressedRestart.png');

    this.load.image('gohomeBtn', 'assets/ui/buttons/goHomeBtn.png');
    this.load.image('settingsBtn', 'assets/ui/buttons/settingsBtn.png');
    this.load.image('pressedSettingsBtn', 'assets/ui/buttons/pressedSettingsBtn.png');
    this.load.image('gohomeBtnPressed', 'assets/ui/buttons/pressedgoHome.png');
    this.load.image('forfeitBtn', 'assets/ui/buttons/forfeitBtn.png');

    this.load.image('resumeBtn', 'assets/ui/buttons/resumeBtn.png');
    this.load.image('characterInfoBtn', 'assets/ui/buttons/characterInfoBtn.png');
    preloadAchievementsButton.call(this);
    [
        ['resumeBtnGrey', 'resumeBtnGrey'],
        ['restartBtnGrey', 'restartBtnGrey'],
        ['restartBtnPressedGrey', 'pressedRestartGrey'],
        ['gohomeBtnGrey', 'goHomeBtnGrey'],
        ['gohomeBtnPressedGrey', 'pressedgoHomeGrey'],
        ['settingsBtnGrey', 'settingsBtnGrey'],
        ['pressedSettingsBtnGrey', 'pressedSettingsBtnGrey'],
        ['characterInfoBtnGrey', 'characterInfoBtnGrey']
    ].forEach(([key, file]) => this.load.image(key, `assets/ui/buttons/${file}.png`));

    for (let i = 1; i < 5; i++) {
        this.load.image('countdown' + i, 'assets/hud/countdown' + i + '.png');
    }

    this.load.image('ready', 'assets/menu/READY.png');
    this.load.image('selectedoverlay', 'assets/menu/selectedOverlay.png');


    // =====================================================
    // HAZARDS
    // =====================================================

    this.load.spritesheet('sandstorm', 'assets/maps/desert/sandstorm.png', {frameWidth: 1000, frameHeight: 600});    
    this.load.spritesheet('blizzard', 'assets/maps/snowy/blizzard.png', {frameWidth: 1000, frameHeight: 600});
    this.load.spritesheet('rainstorm', 'assets/maps/jungle/rainstorm.png', {frameWidth: 1000, frameHeight: 600});

    this.load.audio('storm', 'audio/sandstorm.wav');
    this.load.audio('rainfadein', 'audio/rainfadein.wav');
    this.load.audio('rainloop', 'audio/rainloop.wav');

    // =====================================================
    // EFFECTS
    // =====================================================

    this.load.image('doublejump', 'assets/effects/DoubleJump.png');
    this.load.image('plungedAura', 'assets/statusailments/plungedAura.png');

    // =====================================================
    // UNIVERSAL
    // =====================================================

    this.load.spritesheet('uni-ledgepull', 'assets/sprites/universal/uni-ledgepull.png', { frameWidth: 100, frameHeight: 100 });
    this.load.spritesheet('uni-slam', 'assets/sprites/universal/uni-slam.png', { frameWidth: 100, frameHeight: 100 });
    this.load.image('shieldbreak', 'assets/hud/shieldbreak.png');
    this.load.image('blockshield', 'assets/effects/resistanceshield.png');

    preloadFighterSprites.call(this);

    // =====================================================
    // MISC SPRITESHEETS/ASSETS
    // =====================================================

    this.load.spritesheet(
        'upbambooGrow',
        'assets/maps/jungle/upBamboo.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );
    this.load.spritesheet(
        'upgrassGrow',
        'assets/effects/upGrass.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );
    this.load.spritesheet(
        'upgrassGrowMalevolent',
        'assets/effects/upGrass-malevolent.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );
    this.load.image('ingrass', 'assets/effects/ingrass.png');
    this.load.image('ingrassMalevolent', 'assets/effects/ingrass-malevolent.png');
    this.load.image('impactcrater', 'assets/effects/impactcrater.png');
    preloadImpactTextures(this.load);




    // =====================================================
    // AUDIO - GLOBAL
    // =====================================================

    this.load.audio('anyhit', 'audio/hit1.mp3');
    this.load.audio('miss', 'audio/swordslash.wav');

    this.load.audio('countdown', 'audio/countdown.wav');

    this.load.audio('swosh', 'audio/swosh.wav');

    this.load.audio('slamimpact', 'audio/slamimpact.wav');
    this.load.audio('gameStamp', 'audio/game.wav');

    this.load.audio('scytheslam', 'audio/scytheslam.wav');

    // =====================================================
    // AUDIO - SWORDMAN
    // =====================================================

    this.load.audio('swordthirdhitsfx', 'audio/swordlunge.wav');
    this.load.audio('lunge', 'audio/Dodge3.wav');
    this.load.audio('swordslash1', 'audio/swordslash1.wav');
    this.load.audio('swordslash2', 'audio/swordslash2.wav');
    this.load.audio('quickdraw', 'audio/quickdraw.wav');

    this.load.audio('teleport', 'audio/teleport.wav');


    // =====================================================
    // AUDIO - AXEMAN
    // =====================================================

    this.load.audio('axethirdhitsfx', 'audio/snd_damage_c.wav');
    this.load.audio('axecleavesfx', 'audio/axechop.wav');
    this.load.audio('axeslash1', 'audio/axeslash1.wav');
    this.load.audio('axeslash2', 'audio/axeslash2.wav');

    this.load.audio('chainsaw', 'audio/chainsaw.wav');
    this.load.audio('deactivatechainsaw', 'audio/deactivatechainsaw.wav');
    this.load.audio('collectwood', 'audio/collectwood.wav');
    this.load.audio('plankbreak', 'audio/plankbreak.wav');
    this.load.audio('placeplank','audio/placeplank.wav');

    // =====================================================
    // AUDIO - FISHERMAN
    // =====================================================

    this.load.audio('rodthirdhitsfx', 'audio/whipcrack.wav');
    this.load.audio('whoosh', 'audio/hookwhoosh.wav');

    // =====================================================
    // AUDIO - SCYTHEMAN
    // =====================================================

    this.load.audio('scythethirdhitsfx', 'audio/scythethird.wav');
    this.load.audio('slash', 'audio/slash.mp3');
    this.load.audio('twirl', 'audio/Twirling.mp3');
    this.load.audio('slice', 'audio/preslice.wav');

    // =====================================================
    // AUDIO - HAMMERMAN
    // =====================================================

    this.load.audio('hammerhit', 'audio/punch.wav');
    this.load.audio('repair', 'audio/Hitwrench.mp3');

    this.load.audio('rocksliding', 'audio/rocksliding.wav');
    this.load.audio('flytrapgulp', 'audio/flytrapgulp.wav');
    this.load.audio('ratchet', 'audio/ratchet.wav');
    this.load.audio('crowbarslam', 'audio/crowbarslam.wav');
    this.load.audio('ripfling', 'audio/ripfling.wav');
    this.load.audio('rip1', 'audio/rip1.wav');
    this.load.audio('rip2', 'audio/rip2.wav');
    this.load.audio('rip3', 'audio/rip3.wav');
    this.load.audio('falling', 'audio/falling.wav');
    this.load.audio('danger', 'audio/danger.wav');
    this.load.audio('sledgehammerhit', 'audio/sledgehammerhit.wav');
    this.load.audio('sledgewhoosh', 'audio/sledgewhoosh.wav');
    this.load.audio('sledgehammerquickslam', 'audio/quickslamgrounded.wav');
    this.load.audio('steelplank', 'audio/steelplank.wav');
    this.load.audio('thicksteelplank', 'audio/steelplank2.wav');


    // =====================================================
    // AUDIO - ROCKMAN
    // =====================================================

    this.load.audio('slatepunch', 'audio/slatepunch.wav');
    this.load.audio('rockbreak', 'audio/rockbreak.wav');
    this.load.audio('plunge', 'audio/plunge.mp3');
    this.load.audio('slatelight1', 'audio/slatelight1.wav');
    this.load.audio('slatelight2', 'audio/slatelight2.wav');
    this.load.audio('slateheal', 'audio/slateheal.wav');
    this.load.audio('grasstick', 'audio/grasstick.wav');

    // =====================================================
    // AUDIO - CROWBARMAN
    // =====================================================

    this.load.audio('grab', 'audio/snd_grab.wav');
    this.load.audio('crowbarhit', 'audio/hl_crowbar.mp3');
    this.load.audio('crowbarclang1', 'audio/crowbarclang1.wav');
    this.load.audio('crowbarclang2', 'audio/crowbarclang2.wav');

    // =====================================================
    // AUDIO - GUNMAN
    // =====================================================

    this.load.audio('gunshot', 'audio/fire.wav');
    this.load.audio('reload', 'audio/reload.mp3');
    this.load.audio('explosion', 'audio/explosion.wav');
    this.load.audio('gunspecialend', 'audio/gunspecialend.mp3')
    this.load.audio('recoilShot', 'audio/recoilShot.wav');
    this.load.audio('shotgun', 'audio/shotgun.wav');


    // =====================================================
    // AUDIO - MISC
    // =====================================================

    this.load.audio('harvest', 'audio/harvest.wav');
    this.load.audio('damn', 'audio/daaaaaamn.wav');
    this.load.audio('glassbreak', 'audio/glassbreak.wav');
    this.load.audio('glasspunch', 'audio/glasspunch.wav');
    this.load.audio('icebreak', 'audio/icebreak.wav');
    this.load.audio('block', 'audio/block.wav');
    this.load.audio('longswordparry', 'audio/longswordparry.wav');
    this.load.audio('lawnmower-loop', 'audio/lawnmower-loop.wav');
    this.load.audio('lawnmower-end', 'audio/lawnmower-end.wav');
    this.load.audio('lawnmower-crash', 'audio/lawnmowercrash.wav');
    this.load.audio('whirlingloop', 'audio/whirlingloop.wav');
    this.load.audio('cannonshot', 'audio/cannonshot.wav');
    this.load.audio('cannonexplosion', 'audio/cannonexplosion.wav');

    // =====================================================
    // AUDIO - AUTOMATICALLY ADDED
    // =====================================================

    this.load.audio('reel', 'audio/reel.wav');

    // =====================================================
    // AUDIO - NEW (added by add-audio.js, move into a section if you like)
    // =====================================================

    this.load.audio('superexplosion', 'audio/superexplosion.mp3');
    this.load.audio('critical', 'audio/critical.wav');
    this.load.audio('spikeimpact', 'audio/spikeimpact.wav');

}

export function preloadFighterSprites() {
    // =====================================================
    // AXEMAN
    // =====================================================

    this.load.image(
        'axeman',
        'assets/sprites/axeman/axeman-default.png'
    );
    this.load.image('axeprojectile', 'assets/sprites/axeman/axeprojectile.png');

    this.load.spritesheet(
        'axeatk',
        'assets/sprites/axeman/axeatk1.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'axeatkthird',
        'assets/sprites/axeman/axeatk2.png',
        {
            frameWidth: 75,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'axeatktilt',
        'assets/sprites/axeman/axetilt.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );
    this.load.image('chopped', 'assets/statusailments/woodcrack.png');

    // =====================================================
    // SWORDMAN
    // =====================================================

    this.load.image(
        'swordman',
        'assets/sprites/swordman/swordman-default.png'
    );

    
    

    this.load.spritesheet(
        'swordatk',
        'assets/sprites/swordman/swordatk1.1.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'swordatksecond',
        'assets/sprites/swordman/swordatk1.2.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'swordmanintro',
        'assets/sprites/swordman/intro.png',
        {
            frameWidth: 130,
            frameHeight: 200
        }
    );

    this.load.spritesheet(
        'swordatkthird',
        'assets/sprites/swordman/swordatk1.3.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.image('longswordblock', 'assets/sprites/swordman/longswordblock.png');

    this.load.spritesheet(
        'swordatktilt',
        'assets/sprites/swordman/swordatk3.png',
        {
            frameWidth: 100,
            frameHeight: 50
        }
        
    );
    this.load.spritesheet('sheathe', 'assets/sprites/swordman/sheathe.png', { frameWidth: 200, frameHeight: 75 });
    this.load.spritesheet('sheatheatk', 'assets/sprites/swordman/sheateatk.png', { frameWidth: 200, frameHeight: 75 });

    // =====================================================
    // SWORDMAN - DAGGER
    // =====================================================

    this.load.image(
        'daggerman',
        'assets/sprites/swordman/swordman-dagger.png'
    );
    this.load.spritesheet(
        'daggeratk',
        'assets/sprites/swordman/daggeratk.png',
        {
            frameWidth: 75,
            frameHeight: 50
        }
    );

    // =====================================================
    // AXEMAN - CHAINSAW
    // =====================================================

    this.load.image(
        'chainsawman',
        'assets/sprites/axeman/axeman-chainsaw.png'
    );
    
    this.load.spritesheet(
        'activechainsaw',
        'assets/sprites/axeman/activechainsaw.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );
    this.load.spritesheet(
        'inactivechainsaw',
        'assets/sprites/axeman/inactivechainsaw.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    )
    this.load.spritesheet(
        'woodcollect',
        'assets/sprites/axeman/woodcollect.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    )

    this.load.spritesheet(
        'clawhammer',
        'assets/sprites/axeman/clawhammer.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    )
    this.load.image(
        'plank',
        'assets/sprites/axeman/plank.png'
    )


    // =====================================================
    // FISHERMAN
    // =====================================================

    this.load.image(
        'fisherman',
        'assets/sprites/fisherman/fisherman-default.png'
    );

    this.load.image(
        'hook',
        'assets/sprites/fisherman/hook.png'
    );

    this.load.image(
        'linelessrod',
        'assets/sprites/fisherman/linelessRod.png'
    );

    this.load.spritesheet(
        'reelin',
        'assets/sprites/fisherman/reelIn.png',
        {
            frameWidth: 300,
            frameHeight: 300
        }
    );

    this.load.spritesheet(
        'rodatk',
        'assets/sprites/fisherman/testrodAtk.png',
        {
            frameWidth: 300,
            frameHeight: 300
        }
    );
    this.load.spritesheet('fishslap', 'assets/sprites/fisherman/fishermanslap.png', { frameWidth: 300, frameHeight: 300 });
    this.load.image('fish1', 'assets/sprites/fisherman/fish1.png');
    this.load.image('fish2', 'assets/sprites/fisherman/fish2.png');
    this.load.image('fish3', 'assets/sprites/fisherman/fish3.png');

    // TRAPPER
    this.load.image(
        'trapperman',
        'assets/sprites/fisherman/fisherman-trapper.png'
    );

    // harpoonlessatk is the same swing with the harpoon left behind in the foe.
    this.load.spritesheet(
        'harpoonatk',
        'assets/sprites/fisherman/harpoonatk.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'harpoonlessatk',
        'assets/sprites/fisherman/harpoonlessatk.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'netthrow',
        'assets/sprites/fisherman/net_throw.png',
        {
            frameWidth: 130,
            frameHeight: 50
        }
    );

    this.load.image('harpoon', 'assets/sprites/fisherman/harpoon.png');
    this.load.image('netinair', 'assets/sprites/fisherman/netInAir.png');
    this.load.image('netonground', 'assets/sprites/fisherman/netOnGround.png');
    this.load.image('netted', 'assets/statusailments/netted.png');

    // =====================================================
    // SCYTHEMAN
    // =====================================================

    this.load.image(
        'scytheman',
        'assets/sprites/scytheman/scytheman-default.png'
    );

    this.load.image('lawnmowerman', 'assets/sprites/scytheman/scytheman-lawnmower.png');
    this.load.image('lawnmower-held', 'assets/sprites/scytheman/lawnmower-held.png');
    this.load.image('lawnmower-only', 'assets/sprites/scytheman/lawnmower-only.png');
    this.load.spritesheet('lawnmowerrun', 'assets/sprites/scytheman/lawnmowerrun.png', { frameWidth: 130, frameHeight: 75 });
    this.load.spritesheet('pullcord', 'assets/sprites/scytheman/pullcord.png', { frameWidth: 130, frameHeight: 75 });

    this.load.image(
        'whitescythe',
        'assets/sprites/scytheman/whitescythe.png'
    );

    this.load.image(
        'resistanceshield',
        'assets/sprites/scytheman/resistanceshield.png'
    );

    this.load.image(
        'timeclock',
        'assets/sprites/scytheman/timeClock.png'
    );

    this.load.image(
        'slasheffect',
        'assets/impact/slasheffect.png'
    );

    this.load.spritesheet(
        'scytheatk',
        'assets/sprites/scytheman/scytheatk1.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'scytheatktilt',
        'assets/sprites/scytheman/scythelightatk.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );

    // =====================================================
    // HAMMERMAN
    // =====================================================

    this.load.image(
        'hammerman',
        'assets/sprites/hammerman/hammerman-default.png'
    );
    this.load.image(
        'lightsteel',
        'assets/sprites/hammerman/steelplank.png'
    );

    this.load.image(
        'strongsteel',
        'assets/sprites/hammerman/thicksteelplank.png'
    );
    for (const stage of [1, 2, 3]) {
        this.load.image(`plank_crack${stage}`, `assets/sprites/axeman/plank-crack${stage}.png`);
        this.load.image(`lightsteel_crack${stage}`, `assets/sprites/hammerman/steelplank-crack${stage}.png`);
        this.load.image(`strongsteel_crack${stage}`, `assets/sprites/hammerman/thicksteelplank-crack${stage}.png`);
    }


    this.load.spritesheet(
        'hammeratk',
        'assets/sprites/hammerman/malletswing1.1.png',
        {
            frameWidth: 200,
            frameHeight: 100
        }
    );
    this.load.spritesheet(
        'hammerdash',
        'assets/sprites/hammerman/malletswing1.3.png',
        {
            frameWidth: 100,
            frameHeight: 100
        }
    );
    this.load.spritesheet(
        'hammermanintro',
        'assets/sprites/hammerman/malletintro.png',
        {
            frameWidth: 200,
            frameHeight: 100
        }
    );
    this.load.spritesheet(
        'hammeratkheal',
        'assets/sprites/hammerman/malletswing1.2.png',
        {
            frameWidth: 130,
            frameHeight: 75
        }
    );

    //HAMMERMAN // SLEDGEHAMMER

    this.load.image(
        'sledgehammerman',
        'assets/sprites/hammerman/hammerman-sledgehammer.png'
    );
    this.load.spritesheet(
        'sledgehammeratk',
        'assets/sprites/hammerman/sledgehammerswing.png',
        {
            frameWidth: 150,
            frameHeight: 150
        }
    );
    this.load.spritesheet(
        'whirlwind',
        'assets/sprites/hammerman/whirlwind.png',
        {
            frameWidth: 200,
            frameHeight: 200
        }
    );
    this.load.image(
        'sledge_idle',
        'assets/sprites/hammerman/sledge_idle.png'
    );
    this.load.spritesheet(
        'sledge_walk',
        'assets/sprites/hammerman/sledge_walk.png',
        {
            frameWidth: 150,
            frameHeight: 150
        }
    );
    this.load.spritesheet(
        'sledgehammerquickslam1',
        'assets/sprites/hammerman/quickslam.png',
        {
            frameWidth: 175,
            frameHeight: 175
        }
    );
    this.load.spritesheet(
        'sledgehammerquickslam2',
        'assets/sprites/hammerman/quickslam2.png',
        {
            frameWidth: 175,
            frameHeight: 175
        }
    );

    // =====================================================
    // ROCKMAN
    // =====================================================

    this.load.image(
        'rockman',
        'assets/sprites/rockman/rockman-default-1.png'
    );

    this.load.image(
        'rockmanphase1',
        'assets/sprites/rockman/rockman-default-2.png'
    );

    this.load.image(
        'rockmanphase2',
        'assets/sprites/rockman/rockman-default-3.png'
    );

    this.load.image(
        'rockmanphase3',
        'assets/sprites/rockman/rockman-default-4.png'
    );

    // His arms: first punch, second punch and the third hit, one after another.
    this.load.spritesheet(
        'slateatk1',
        'assets/sprites/rockman/slateatk1.1.png',
        {
            frameWidth: 130,
            frameHeight: 100
        }
    );

    this.load.spritesheet(
        'slateatktilt',
        'assets/sprites/rockman/slateatktilt.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );

    this.load.spritesheet(
        'slateplunge',
        'assets/sprites/rockman/slateplunge1.1.png',
        {
            frameWidth: 130,
            frameHeight: 100
        }
    );

    this.load.image('sandman', 'assets/sprites/rockman/rockman-sand.png');
    this.load.image('sandstonespin', 'assets/sprites/rockman/sandstonespin.png');
    this.load.image('dustdevil', 'assets/sprites/rockman/dustdevil.png');
    this.load.image('sinkhole', 'assets/sprites/rockman/sinkhole.png');
    this.load.spritesheet('sandbagpull', 'assets/sprites/rockman/sandbagpull.png', { frameWidth: 150, frameHeight: 150 });
    this.load.image('lilsandbag', 'assets/sprites/rockman/lilsandbag.png');
    this.load.image('placedsandbag', 'assets/sprites/rockman/placedsandbag.png');
    for (const stage of [1, 2, 3]) {
        this.load.image(`placedsandbag_crack${stage}`, `assets/sprites/rockman/placedsandbag-crack${stage}.png`);
    }

    this.load.spritesheet(
        'sandslashdown',
        'assets/sprites/rockman/sandslashdown.png',
        {
            frameWidth: 50,
            frameHeight: 125
        }
    );

    this.load.spritesheet(
        'sandslashup',
        'assets/sprites/rockman/sandslashup.png',
        {
            frameWidth: 50,
            frameHeight: 125
        }
    );

    this.load.spritesheet(
        'sandstonedown',
        'assets/sprites/rockman/sandstonedown.png',
        {
            frameWidth: 50,
            frameHeight: 125
        }
    );

    this.load.spritesheet(
        'sandstoneup',
        'assets/sprites/rockman/sandstoneup.png',
        {
            frameWidth: 50,
            frameHeight: 125
        }
    );

    this.load.spritesheet(
        'glassfist',
        'assets/sprites/rockman/glassfist.png',
        {
            frameWidth: 125,
            frameHeight: 125
        }
    );

    // =====================================================
    // CROWBARMAN
    // =====================================================

    this.load.image(
        'crowbarman',
        'assets/sprites/crowbarman/crowbarman-default.png'
    );
    this.load.image('demolitionistman', 'assets/sprites/crowbarman/crowbarman-demolishionist.png');

    this.load.spritesheet(
        'crowbaratk',
        'assets/sprites/crowbarman/crowbaratk.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );

    this.load.spritesheet(
        'crowbargrab',
        'assets/sprites/crowbarman/crowbargrab.png',
        {
            frameWidth: 200,
            frameHeight: 200
        }
    );
    this.load.spritesheet('grabspin', 'assets/sprites/crowbarman/grabspin.png', { frameWidth: 200, frameHeight: 200 });
    this.load.spritesheet('bigcrowbarslam', 'assets/sprites/crowbarman/bigcrowbarslam.png', { frameWidth: 200, frameHeight: 150 });
    this.load.spritesheet('tapecast', 'assets/sprites/crowbarman/tapecast.png', { frameWidth: 75, frameHeight: 60 });
    this.load.image('lilcrowbar', 'assets/sprites/crowbarman/lilcrowbar.png');
    this.load.image('tapestrip', 'assets/sprites/crowbarman/tapestrip.png');
    this.load.image('tapefist', 'assets/sprites/crowbarman/tapefist.png');
    this.load.image('bigcrowbar', 'assets/sprites/crowbarman/bigcrowbar.png');

    // =====================================================
    // GUNMAN
    // =====================================================

    this.load.image(
        'gunman',
        'assets/sprites/gunman/gunman-default.png'
    );

    this.load.spritesheet(
        'gunmanatk',
        'assets/sprites/gunman/gunmanatk.png',
        {
            frameWidth: 50,
            frameHeight: 50
        }
    );
    this.load.spritesheet(
        'explosion',
        'assets/impact/explosion.png',
        {
            frameWidth: 120,
            frameHeight: 200
        }

    );
    this.load.spritesheet(
        'gunmanspecial',
        'assets/sprites/gunman/gunmanspecial.png',
        {
            frameWidth: 75,
            frameHeight: 75
        }
    );
    this.load.spritesheet('shotgunfire', 'assets/sprites/gunman/shotgunfire.png', { frameWidth: 100, frameHeight: 100 });
    preloadGoldTextures(this.load);
    preloadGlassTextures(this.load);
}

export function preloadCharacterIcons() {
    const characterTextures = [
        ['axeman', 'assets/sprites/axeman/axeman-default.png'],
        ['chainsawman', 'assets/sprites/axeman/axeman-chainsaw.png'],
        ['swordman', 'assets/sprites/swordman/swordman-default.png'],
        ['daggerman', 'assets/sprites/swordman/swordman-dagger.png'],
        ['fisherman', 'assets/sprites/fisherman/fisherman-default.png'],
        ['trapperman', 'assets/sprites/fisherman/fisherman-trapper.png'],
        ['scytheman', 'assets/sprites/scytheman/scytheman-default.png'],
        ['lawnmowerman', 'assets/sprites/scytheman/scytheman-lawnmower.png'],
        ['hammerman', 'assets/sprites/hammerman/hammerman-default.png'],
        ['sledgehammerman', 'assets/sprites/hammerman/hammerman-sledgehammer.png'],
        ['rockman', 'assets/sprites/rockman/rockman-default-1.png'],
        ['sandman', 'assets/sprites/rockman/rockman-sand.png'],
        ['crowbarman', 'assets/sprites/crowbarman/crowbarman-default.png'],
        ['demolitionistman', 'assets/sprites/crowbarman/crowbarman-demolishionist.png'],
        ['gunman', 'assets/sprites/gunman/gunman-default.png']
    ];

    characterTextures.forEach(([key, path]) => this.load.image(key, path));
}
