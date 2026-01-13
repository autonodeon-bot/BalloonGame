
import Phaser from 'phaser';
import { ElementType, PlayerData } from '../types';
import { audio } from '../services/audioService';
import { getTranslation } from '../services/localization';

export const gameEvents = new Phaser.Events.EventEmitter();

class BootScene extends Phaser.Scene {
    declare make: Phaser.GameObjects.GameObjectCreator;
    declare scene: Phaser.Scenes.ScenePlugin;

    constructor() {
        super('Boot');
    }

    preload() {
        const generateOrb = (color: number, secondary: number, label: string) => {
            const graphics = this.make.graphics({ x: 0, y: 0 });
            graphics.fillStyle(color, 1);
            graphics.fillCircle(32, 32, 30);
            graphics.fillStyle(0xffffff, 0.2);
            graphics.fillCircle(24, 24, 12);
            graphics.lineStyle(3, secondary, 1);
            
            switch(label) {
                case ElementType.FIRE:
                    graphics.strokeCircle(32, 32, 28);
                    graphics.beginPath(); 
                    graphics.moveTo(32, 2); graphics.lineTo(32, 62); 
                    graphics.moveTo(2, 32); graphics.lineTo(62, 32);
                    graphics.strokePath();
                    break;
                case ElementType.WATER:
                    graphics.strokeRect(22, 22, 20, 20);
                    graphics.strokeCircle(32, 32, 25);
                    break;
                case ElementType.EARTH:
                    graphics.fillStyle(secondary, 0.5);
                    graphics.fillRect(16, 16, 32, 32);
                    graphics.strokeRect(16, 16, 32, 32);
                    break;
                case ElementType.AIR:
                    graphics.strokeCircle(32, 32, 10);
                    graphics.strokeCircle(32, 32, 20);
                    break;
                case ElementType.LIGHTNING:
                    graphics.lineStyle(2, 0xffff00);
                    graphics.beginPath();
                    graphics.moveTo(25, 15); graphics.lineTo(40, 32); graphics.lineTo(25, 32); graphics.lineTo(40, 50);
                    graphics.strokePath();
                    break;
                case ElementType.VOID:
                    graphics.fillStyle(0x000000); graphics.fillCircle(32, 32, 28);
                    graphics.lineStyle(2, 0x5500aa); graphics.strokeCircle(32, 32, 30);
                    break;
                case ElementType.RAINBOW:
                    graphics.lineStyle(4, 0xff0000); graphics.strokeCircle(32, 32, 28);
                    graphics.lineStyle(4, 0x00ff00); graphics.strokeCircle(32, 32, 20);
                    graphics.lineStyle(4, 0x0000ff); graphics.strokeCircle(32, 32, 12);
                    break;
                case ElementType.BOMB:
                    graphics.fillStyle(0x000000, 1); graphics.fillCircle(32, 32, 30);
                    graphics.lineStyle(2, 0xff0000); graphics.lineBetween(32, 2, 32, 15);
                    graphics.fillStyle(0xffaa00); graphics.fillCircle(32, 2, 4);
                    break;
            }
            graphics.generateTexture(label, 64, 64);
        };

        generateOrb(0xff4400, 0xffaa00, ElementType.FIRE);
        generateOrb(0x0088ff, 0x00ffff, ElementType.WATER);
        generateOrb(0x44aa44, 0x228822, ElementType.EARTH);
        generateOrb(0xeeeeee, 0x999999, ElementType.AIR);
        generateOrb(0x8800ff, 0xff00ff, ElementType.LIGHTNING);
        generateOrb(0x110022, 0x000000, ElementType.VOID);
        generateOrb(0xffffff, 0xcccccc, ElementType.RAINBOW);
        generateOrb(0x222222, 0xff0000, ElementType.BOMB);

        const cannon = this.make.graphics({ x: 0, y: 0 });
        cannon.fillStyle(0x444444); cannon.fillCircle(40, 40, 40);
        cannon.fillStyle(0x666666); cannon.fillRect(30, 0, 20, 40);
        cannon.fillStyle(0x00ffff); cannon.fillCircle(40, 40, 10);
        cannon.generateTexture('cannon', 80, 80);

        const p = this.make.graphics({x:0, y:0});
        p.fillStyle(0xffffff); p.fillCircle(4,4,4);
        p.generateTexture('particle', 8, 8);
    }

    create() {
        this.scene.start('MainScene');
    }
}

class MainScene extends Phaser.Scene {
    declare add: Phaser.GameObjects.GameObjectFactory;
    declare input: Phaser.Input.InputPlugin;
    declare scale: Phaser.Scale.ScaleManager;
    declare matter: Phaser.Physics.Matter.MatterPhysics;
    declare registry: Phaser.Data.DataManager;
    declare tweens: Phaser.Tweens.TweenManager;
    declare cameras: Phaser.Cameras.Scene2D.CameraManager;
    declare time: Phaser.Time.Clock;
    declare scene: Phaser.Scenes.ScenePlugin;

    private cannon!: Phaser.GameObjects.Sprite;
    private currentOrb: Phaser.Physics.Matter.Image | null = null;
    private nextOrbType: ElementType = ElementType.FIRE;
    private nextOrbPreview!: Phaser.GameObjects.Image;
    private isAiming = false;
    private trajectoryGraphics!: Phaser.GameObjects.Graphics;
    private wallGraphics!: Phaser.GameObjects.Graphics;
    private dangerLine!: Phaser.GameObjects.Graphics;
    private score = 0;
    private level = 1;
    private totalLevelRows = 5;
    private rowsSpawned = 0;
    private rowsQueue = 0; 
    private shotPower = 35; 
    private aimAssist = false;
    private wind = 0;
    private isGhostShot = false;
    private combo = 0;
    private comboTimer: Phaser.Time.TimerEvent | null = null;
    private turnCounter = 0;
    private shotsPerShift = 3; 
    private rowHeight = 56; 
    private orbRadius = 30;
    private orbs: Phaser.Physics.Matter.Image[] = [];
    private particleEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
    private catOrb = 0;
    private catWall = 0;
    private catProjectile = 0;

    constructor() {
        super('MainScene');
    }

    init() {
        const playerData: PlayerData = this.registry.get('playerData');
        this.level = playerData?.level || 1;
        this.wind = (Math.random() * 2 - 1) * (0.1 + this.level * 0.02);
        this.totalLevelRows = 4 + Math.min(this.level, 15);
        this.rowsSpawned = 0;
        const initialOnScreen = 4;
        this.rowsQueue = Math.max(0, this.totalLevelRows - initialOnScreen);
        this.score = 0;
        this.combo = 0;
        const upgrades = playerData?.upgrades || { shotPower: 1, aimAssist: false };
        this.shotPower = 38 + (upgrades.shotPower * 4);
        this.aimAssist = upgrades.aimAssist;
        if (playerData?.settings) {
            audio.setVolumes(playerData.settings.soundVolume, playerData.settings.musicVolume);
        }
        this.orbs = [];
        this.currentOrb = null;
        this.isAiming = false;
        this.turnCounter = 0;

        // Dynamic scaling based on screen width
        const screenWidth = this.scale.width;
        if (screenWidth < 600) {
            this.orbRadius = Math.floor(screenWidth / 14); // More bubbles on small screens
            this.rowHeight = Math.floor(this.orbRadius * 1.8);
        } else {
            this.orbRadius = 30;
            this.rowHeight = 56;
        }

        this.registry.events.on('changedata', this.onRegistryChange, this);
    }

    onRegistryChange(parent: any, key: string, data: any) {
        if (key === 'playerData') {
            const up = data.upgrades;
            this.shotPower = 38 + (up.shotPower * 4);
            this.aimAssist = up.aimAssist;
            if (data.settings) {
                audio.setVolumes(data.settings.soundVolume, data.settings.musicVolume);
            }
        }
    }

    create() {
        // High physics resolution for better collision handling
        // @ts-ignore
        this.matter.world.engine.positionIterations = 10;
        // @ts-ignore
        this.matter.world.engine.velocityIterations = 10;

        this.matter.world.setBounds(0, -500, this.scale.width, this.scale.height * 2);
        this.matter.world.setGravity(0, 0.8); 

        this.catOrb = this.matter.world.nextCategory();
        this.catWall = this.matter.world.nextCategory();
        this.catProjectile = this.matter.world.nextCategory();

        this.matter.add.rectangle(0, this.scale.height/2, 40, this.scale.height * 2, { isStatic: true, label: 'WallLeft', friction: 0, restitution: 0.8 }).collisionFilter.category = this.catWall;
        this.matter.add.rectangle(this.scale.width, this.scale.height/2, 40, this.scale.height * 2, { isStatic: true, label: 'WallRight', friction: 0, restitution: 0.8 }).collisionFilter.category = this.catWall;
        this.matter.add.rectangle(this.scale.width/2, -100, this.scale.width, 100, { isStatic: true, label: 'Ceiling', friction: 0.5 }).collisionFilter.category = this.catWall;

        this.wallGraphics = this.add.graphics();
        this.drawWalls();

        this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'particle').setOrigin(0).setAlpha(0.05).setTint(0x2222ff);
        this.dangerLine = this.add.graphics();

        this.cannon = this.add.sprite(this.scale.width / 2, this.scale.height - 100, 'cannon').setDepth(10);
        this.drawDangerLine();
        
        this.createNextOrbUI();
        this.trajectoryGraphics = this.add.graphics();

        this.particleEmitter = this.add.particles(0, 0, 'particle', {
            speed: { min: 100, max: 200 },
            angle: { min: 0, max: 360 },
            scale: { start: 1, end: 0 },
            lifespan: 500,
            active: true,
            emitting: false
        }).setDepth(20);

        this.generateInitialRows(4);
        this.randomizeNextOrb();

        this.input.on('pointerdown', this.handleInputDown, this);
        this.input.on('pointermove', this.updateAim, this);
        this.input.on('pointerup', this.shoot, this);
        this.matter.world.on('collisionstart', this.handleCollision, this);

        this.emitStats();
    }
    
    update() {
        if (this.currentOrb && this.currentOrb.body) {
            this.currentOrb.applyForce(new Phaser.Math.Vector2(this.wind * 0.003, 0));
            
            const voidOrbs = this.orbs.filter(o => o.active && o.getData('type') === ElementType.VOID);
            voidOrbs.forEach(voidOrb => {
                if (this.currentOrb && this.currentOrb.body) {
                    const dist = Phaser.Math.Distance.Between(voidOrb.x, voidOrb.y, this.currentOrb.x, this.currentOrb.y);
                    if (dist < 250) {
                        const angle = Phaser.Math.Angle.Between(this.currentOrb.x, this.currentOrb.y, voidOrb.x, voidOrb.y);
                        const force = 0.015 * (1 - dist/250);
                        this.currentOrb.applyForce(new Phaser.Math.Vector2(Math.cos(angle) * force, Math.sin(angle) * force));
                    }
                }
            });

            if (this.currentOrb.y > this.scale.height + 100) {
                this.destroyCurrentOrb();
                this.advanceTurn();
            }
        }
    }

    destroyCurrentOrb() {
        if (!this.currentOrb) return;
        const particles = this.currentOrb.getData('particles') as Phaser.GameObjects.Particles.ParticleEmitter;
        if (particles) {
            particles.stopFollow();
            particles.destroy();
        }
        this.currentOrb.destroy();
        this.currentOrb = null;
    }

    createNextOrbUI() {
        if (!this.cannon) return;
        const uiX = this.scale.width > 600 ? this.cannon.x + 100 : this.scale.width - 50;
        const uiY = this.cannon.y;
        
        const bg = this.add.circle(uiX, uiY, 25, 0x000000, 0.5).setInteractive();
        bg.setStrokeStyle(2, 0xffffff, 0.3);
        
        const lang = this.registry.get('playerData').language || 'ru';
        const txt = getTranslation(lang, 'swapped').replace('!', '');
        this.add.text(bg.x, bg.y - 40, txt, { fontSize: '10px', color: '#888888' }).setOrigin(0.5);
        
        this.nextOrbPreview = this.add.image(bg.x, bg.y, ElementType.FIRE).setDisplaySize(40, 40);
        
        bg.on('pointerdown', (pointer: any) => {
            pointer.event.stopPropagation();
            this.swapOrb();
        });

        const windText = getTranslation(lang, 'wind');
        this.add.text(20, this.scale.height - 40, `${windText}: ${this.wind.toFixed(2)}`, { fontSize: '12px', color: '#666' });

        this.input.keyboard?.on('keydown-SPACE', () => this.swapOrb());
    }

    drawWalls() {
        if (!this.wallGraphics) return;
        this.wallGraphics.clear();
        this.wallGraphics.lineStyle(2, 0x00ffff, 0.1);
        this.wallGraphics.strokeRect(20, 0, this.scale.width - 40, this.scale.height);
    }

    drawDangerLine() {
        if (!this.dangerLine || !this.cannon) return;
        this.dangerLine.clear();
        const y = this.cannon.y - 120;
        this.dangerLine.lineStyle(1, 0xff0000, 0.3);
        for(let i=0; i < this.scale.width; i+=15) {
            this.dangerLine.moveTo(i, y);
            this.dangerLine.lineTo(i+8, y);
        }
        this.dangerLine.strokePath();
    }

    handleInputDown(pointer: Phaser.Input.Pointer) {
        if (pointer.y > this.scale.height - 150) return; // Prevent clicks on bottom UI
        if (this.currentOrb) return;
        this.isAiming = true;
        this.updateAim(pointer);
    }

    swapOrb() {
        if (this.currentOrb) return; 
        if (!this.registry.get('reserveOrb')) {
            this.registry.set('reserveOrb', Phaser.Utils.Array.GetRandom(this.getAvailableTypes()));
        }
        const current = this.nextOrbType;
        const reserve = this.registry.get('reserveOrb');
        this.nextOrbType = reserve;
        this.registry.set('reserveOrb', current);
        if (this.nextOrbPreview) {
            this.nextOrbPreview.setTexture(this.nextOrbType);
        }
        audio.playPop(); 
    }

    getAvailableTypes() {
        const types = [ElementType.FIRE, ElementType.WATER, ElementType.EARTH];
        if (this.level >= 2) types.push(ElementType.AIR);
        if (this.level >= 3) types.push(ElementType.LIGHTNING);
        if (this.level >= 5) types.push(ElementType.VOID);
        return types;
    }

    randomizeNextOrb() {
        const types = this.getAvailableTypes();
        const roll = Math.random();
        this.isGhostShot = Math.random() < 0.04;
        if (roll < 0.03) this.nextOrbType = ElementType.BOMB;
        else if (roll < 0.05) this.nextOrbType = ElementType.RAINBOW;
        else this.nextOrbType = Phaser.Utils.Array.GetRandom(types);
        if (this.nextOrbPreview) {
            this.nextOrbPreview.setTexture(this.nextOrbType);
            this.nextOrbPreview.setAlpha(this.isGhostShot ? 0.5 : 1);
        }
    }

    generateInitialRows(count: number) {
        if (!this.cannon) return;
        this.orbs.forEach(o => o.destroy());
        this.orbs = [];
        this.rowsSpawned = 0;
        for (let i = 0; i < count; i++) {
            this.generateRow(i);
        }
    }

    generateRow(rowIndex: number) {
        const orbDiameter = this.orbRadius * 2;
        const playableWidth = this.scale.width - 60;
        const usedCols = Math.floor(playableWidth / orbDiameter);
        const gridWidth = usedCols * orbDiameter;
        const startX = (this.scale.width - gridWidth) / 2 + this.orbRadius;
        const isOffset = rowIndex % 2 !== 0;
        const y = 50 + rowIndex * this.rowHeight; 
        const effectiveCols = isOffset ? usedCols - 1 : usedCols;

        for (let c = 0; c < effectiveCols; c++) {
            const xOffset = isOffset ? this.orbRadius : 0;
            const x = startX + c * orbDiameter + xOffset;
            if (this.cannon && y > this.cannon.y - 120) continue;
            const type = Phaser.Utils.Array.GetRandom(this.getAvailableTypes());
            const orb = this.createOrb(x, y, type, true);
            this.orbs.push(orb);
        }
        this.rowsSpawned++;
    }

    createOrb(x: number, y: number, type: ElementType, isStatic: boolean) {
        let friction = 0.005;
        let density = 0.001;
        let restitution = 0.3; 

        if (type === ElementType.EARTH) density = 0.05;
        else if (type === ElementType.WATER) { friction = 0; restitution = 0.8; }
        else if (type === ElementType.AIR) density = 0.0001;

        const orb = this.matter.add.image(x, y, type, undefined, {
            shape: 'circle',
            friction: friction,
            restitution: restitution,
            density: density,
            label: type
        }) as Phaser.Physics.Matter.Image;

        orb.setData('type', type);
        orb.setCircle(this.orbRadius);
        orb.setCollisionCategory(isStatic ? this.catOrb : this.catProjectile);
        
        if (isStatic) {
            orb.setStatic(true);
            orb.setCollidesWith([this.catOrb, this.catProjectile]);
        } else {
            orb.setCollidesWith(this.isGhostShot ? [this.catOrb] : [this.catOrb, this.catWall, this.catProjectile]);
            const particles = this.add.particles(0, 0, 'particle', {
                speed: 10, scale: { start: 0.5, end: 0 },
                lifespan: 300, blendMode: 'ADD', follow: orb
            });
            orb.setData('particles', particles);
        }
        return orb;
    }

    updateAim(pointer: Phaser.Input.Pointer) {
        if (!this.isAiming || !this.cannon) return;
        const angle = Phaser.Math.Angle.Between(this.cannon.x, this.cannon.y, pointer.x, pointer.y);
        this.cannon.rotation = angle + Math.PI / 2; 
        this.drawTrajectory();
    }
    
    drawTrajectory() {
        if (!this.trajectoryGraphics || !this.cannon) return;
        this.trajectoryGraphics.clear();
        const angle = this.cannon.rotation - Math.PI / 2;
        this.trajectoryGraphics.lineStyle(2, 0xffffff, 0.3);
        let cx = this.cannon.x;
        let cy = this.cannon.y;
        let vx = Math.cos(angle) * (this.shotPower * 0.4);
        let vy = Math.sin(angle) * (this.shotPower * 0.4);
        this.trajectoryGraphics.beginPath();
        this.trajectoryGraphics.moveTo(cx, cy);
        const steps = this.aimAssist ? 80 : 25; 
        for(let i=0; i<steps; i++) {
             cx += vx; cy += vy;
             vy += 0.08;
             vx += this.wind * 0.03;
             if (cx < 20 || cx > this.scale.width - 20) { vx *= -0.8; cx += vx; }
             if (i % 2 === 0) this.trajectoryGraphics.lineTo(cx, cy);
             else this.trajectoryGraphics.moveTo(cx, cy);
        }
        this.trajectoryGraphics.strokePath();
    }

    shoot(pointer: Phaser.Input.Pointer) {
        if (!this.isAiming || !this.cannon) return;
        this.isAiming = false;
        if (this.trajectoryGraphics) this.trajectoryGraphics.clear();
        if (this.currentOrb) return; 

        const angle = this.cannon.rotation - Math.PI / 2;
        this.currentOrb = this.createOrb(this.cannon.x, this.cannon.y, this.nextOrbType, false);
        const velocity = new Phaser.Math.Vector2(Math.cos(angle), Math.sin(angle)).scale(this.shotPower);
        this.currentOrb.setVelocity(velocity.x, velocity.y);
        audio.playShoot();
        this.randomizeNextOrb();
        this.wind = (Math.random() * 2 - 1) * (0.1 + this.level * 0.02);
    }

    handleCollision(event: Phaser.Physics.Matter.Events.CollisionStartEvent) {
        event.pairs.forEach(pair => {
            const bodyA = pair.bodyA;
            const bodyB = pair.bodyB;
            if (this.currentOrb && this.currentOrb.body && (bodyA === this.currentOrb.body || bodyB === this.currentOrb.body)) {
                const otherBody = (bodyA === this.currentOrb.body ? bodyB : bodyA);
                if (otherBody.label === 'Ceiling') this.resolveShot(this.currentOrb, null); 
                else if (otherBody.gameObject && otherBody.label !== 'WallLeft' && otherBody.label !== 'WallRight') {
                    const other = otherBody.gameObject as Phaser.Physics.Matter.Image;
                    if (other.getData && other.getData('type')) this.resolveShot(this.currentOrb, other);
                }
            }
        });
    }

    resolveShot(projectile: Phaser.Physics.Matter.Image, target: Phaser.Physics.Matter.Image | null) {
        if (!projectile.active) return;
        const pType = projectile.getData('type');

        // FIX: Anti-overlap logic (Snapping)
        if (target) {
            const angle = Phaser.Math.Angle.Between(target.x, target.y, projectile.x, projectile.y);
            const minDist = this.orbRadius * 1.95;
            projectile.setPosition(
                target.x + Math.cos(angle) * minDist,
                target.y + Math.sin(angle) * minDist
            );
        }

        // Special Fire Pivot logic
        if (target && target.getData('type') === ElementType.FIRE && pType !== ElementType.FIRE && pType !== ElementType.RAINBOW) {
             projectile.setStatic(false);
             projectile.setIgnoreGravity(false);
             projectile.setCollisionCategory(this.catOrb);
             this.matter.add.constraint(target, projectile, this.orbRadius * 2, 0.8);
             this.orbs.push(projectile);
             this.currentOrb = null;
             this.advanceTurn();
             return;
        }

        // Special Air Expansion logic
        if (target && target.getData('type') === ElementType.AIR && pType !== ElementType.AIR) {
            const newScale = target.scaleX * 1.4;
            if (newScale < 2.2) {
                target.setScale(newScale);
                target.setCircle(this.orbRadius * newScale);
                // Push neighbors visually
                this.orbs.forEach(o => {
                    if (o !== target && Phaser.Math.Distance.Between(o.x, o.y, target.x, target.y) < 120) {
                        const ang = Phaser.Math.Angle.Between(target.x, target.y, o.x, o.y);
                        o.setPosition(o.x + Math.cos(ang) * 15, o.y + Math.sin(ang) * 15);
                    }
                });
            }
            this.destroyCurrentOrb();
            this.advanceTurn();
            return;
        }

        const particles = projectile.getData('particles') as Phaser.GameObjects.Particles.ParticleEmitter;
        if (particles) { particles.stop(); particles.stopFollow(); this.time.delayedCall(500, () => particles.destroy()); }

        projectile.setVelocity(0, 0);
        projectile.setStatic(true);
        projectile.setCollisionCategory(this.catOrb);
        this.orbs.push(projectile);
        this.currentOrb = null;
        audio.playPop();

        if (pType === ElementType.BOMB) {
            this.explodeRadius(projectile, 120);
            this.advanceTurn();
            return;
        }

        const matches = this.findMatches(projectile, pType);
        if (matches.length >= 3 || pType === ElementType.RAINBOW) {
            this.processMatches(matches);
        } else {
            this.combo = 0;
            if (this.dangerLine && projectile.y > this.cannon.y - 120) {
                gameEvents.emit('gameOver');
                return;
            }
        }
        this.advanceTurn();
    }

    advanceTurn() {
        this.turnCounter++;
        if (this.turnCounter % this.shotsPerShift === 0) {
            this.shiftRows();
        }
        this.emitStats();
    }

    shiftRows() {
        this.orbs.forEach(o => { if (o.active) o.setPosition(o.x, o.y + this.rowHeight); });
        if (this.rowsQueue > 0) {
            this.generateRowAtTop();
            this.rowsQueue--;
        }
        if (this.orbs.some(o => o.active && o.y > this.cannon.y - 120)) {
            gameEvents.emit('gameOver');
        }
    }

    generateRowAtTop() {
        const rowIndex = this.rowsSpawned;
        const orbDiameter = this.orbRadius * 2;
        const playableWidth = this.scale.width - 60;
        const usedCols = Math.floor(playableWidth / orbDiameter);
        const gridWidth = usedCols * orbDiameter;
        const startX = (this.scale.width - gridWidth) / 2 + this.orbRadius;
        const isOffset = rowIndex % 2 !== 0;
        const y = 50; 
        const effectiveCols = isOffset ? usedCols - 1 : usedCols;

        for (let c = 0; c < effectiveCols; c++) {
            const xOffset = isOffset ? this.orbRadius : 0;
            const x = startX + c * orbDiameter + xOffset;
            const type = Phaser.Utils.Array.GetRandom(this.getAvailableTypes());
            const orb = this.createOrb(x, y, type, true);
            this.orbs.push(orb);
        }
        this.rowsSpawned++;
    }

    explodeRadius(center: Phaser.Physics.Matter.Image, radius: number) {
        const toDestroy = this.orbs.filter(o => o.active && Phaser.Math.Distance.Between(center.x, center.y, o.x, o.y) < radius);
        audio.playExplosion();
        this.processMatches(toDestroy, true);
    }

    findMatches(start: Phaser.Physics.Matter.Image, type: ElementType): Phaser.Physics.Matter.Image[] {
        const matches: Phaser.Physics.Matter.Image[] = [start];
        const queue = [start];
        const visited = new Set([start.body!.id]);
        while(queue.length > 0) {
            const current = queue.shift()!;
            this.orbs.forEach(other => {
                if (!other.active || visited.has(other.body!.id)) return;
                if (Phaser.Math.Distance.Between(current.x, current.y, other.x, other.y) < this.orbRadius * 2.5) {
                    if (other.getData('type') === type || other.getData('type') === ElementType.RAINBOW || type === ElementType.RAINBOW) {
                        visited.add(other.body!.id);
                        matches.push(other);
                        queue.push(other);
                    }
                }
            });
        }
        return matches;
    }

    processMatches(matches: Phaser.Physics.Matter.Image[], isExplosion = false) {
        this.combo++;
        if (this.comboTimer) this.comboTimer.remove();
        this.comboTimer = this.time.delayedCall(2000, () => this.combo = 0);
        const gain = matches.length * 10 * this.combo;
        this.score += gain;
        matches.forEach(m => {
            this.particleEmitter.explode(5, m.x, m.y);
            this.orbs = this.orbs.filter(o => o !== m);
            m.destroy();
        });
        this.dropOrphans();
        this.checkVictory();
        this.emitStats();
    }

    dropOrphans() {
        const activeOrbs = this.orbs.filter(o => o.active);
        const supported = new Set<number>();
        const queue = activeOrbs.filter(o => o.y < 120);
        queue.forEach(o => supported.add(o.body!.id));

        while(queue.length > 0) {
            const current = queue.shift()!;
            activeOrbs.forEach(other => {
                if (supported.has(other.body!.id)) return;
                if (Phaser.Math.Distance.Between(current.x, current.y, other.x, other.y) < this.orbRadius * 2.5) {
                    supported.add(other.body!.id);
                    queue.push(other);
                }
            });
        }

        activeOrbs.forEach(o => {
            if (!supported.has(o.body!.id)) {
                this.orbs = this.orbs.filter(x => x !== o);
                o.setStatic(false);
                o.setCollisionCategory(this.catProjectile);
                this.time.delayedCall(1500, () => o.active && o.destroy());
                this.score += 20;
            }
        });
    }
    
    checkVictory() {
        // FIX: Precise victory check
        const activeCount = this.orbs.filter(o => o.active).length;
        if (activeCount === 0 && this.rowsQueue === 0) {
            this.time.delayedCall(500, () => {
                gameEvents.emit('victory', { score: this.score });
            });
        }
    }

    emitStats() {
        const activeCount = this.orbs.filter(o => o.active).length;
        const total = activeCount + (this.rowsQueue * 6);
        gameEvents.emit('statsUpdate', {
            score: this.score,
            targetsLeft: total,
            combo: this.combo
        });
    }
}

export const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#0f172a',
    scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
        default: 'matter',
        matter: {
            gravity: { y: 0.8, x: 0 },
            debug: false
        }
    },
    scene: [BootScene, MainScene]
};

export default config;
