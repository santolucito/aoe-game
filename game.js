class Game {
    constructor() {
        // Check if config is loaded
        if (typeof GAME_CONFIG === 'undefined') {
            console.error('GAME_CONFIG not loaded! Make sure gameConfig.js is included before game.js');
            alert('Game configuration not loaded. Please refresh the page.');
            throw new Error('GAME_CONFIG not defined');
        }

        this.canvas = document.getElementById('gameCanvas');
        if (!this.canvas) {
            console.error('Canvas element not found!');
            throw new Error('Canvas element not found');
        }
        this.ctx = this.canvas.getContext('2d');
        if (!this.ctx) {
            console.error('Could not get 2D context!');
            throw new Error('Could not get 2D context');
        }
        this.setupCanvas();

        this.mapSize = { width: GAME_CONFIG.map.width, height: GAME_CONFIG.map.height };
        // Center camera on player base
        this.camera = {
            x: (this.mapSize.width / 2) - window.innerWidth / 2,
            y: (this.mapSize.height / 2) - window.innerHeight / 2,
            zoom: 1
        };

        this.resources = {
            food: GAME_CONFIG.startingResources.food,
            wood: GAME_CONFIG.startingResources.wood,
            stone: GAME_CONFIG.startingResources.stone,
            gold: GAME_CONFIG.startingResources.gold,
            population: GAME_CONFIG.startingResources.population,
            maxPopulation: GAME_CONFIG.startingResources.maxPopulation
        };

        this.entities = [];
        this.buildings = [];
        this.selectedEntities = [];
        this.buildingMode = null;
        this.buildingPreview = null;
        this.projectiles = [];

        this.touches = new Map();
        this.lastTouchDistance = 0;

        // Double-click/tap detection
        this.lastClickTime = 0;
        this.lastClickPos = { x: 0, y: 0 };
        this.doubleClickDelay = 300; // ms

        // Game state
        this.gameOver = false;
        this.victory = false;
        this.confetti = [];

        this.init();
    }

    setupCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;

        window.addEventListener('resize', () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        });
    }

    init() {
        this.setupControls();
        this.setupTouchControls();
        this.spawnInitialUnits();
        this.generateMap();
        this.initAI();
        this.gameLoop();
    }

    initAI() {
        // Spawn AI base far from player
        const aiX = this.mapSize.width * 0.25;
        const aiY = this.mapSize.height * 0.25;

        this.buildings.push({
            x: aiX,
            y: aiY,
            width: 80,
            height: 80,
            type: 'townCenter',
            health: 500,
            maxHealth: 500,
            team: 'ai'
        });

        // AI starts with a defensive tower near TC
        this.buildings.push({
            x: aiX + 100,
            y: aiY - 50,
            width: 50,
            height: 50,
            type: 'tower',
            health: 200,
            maxHealth: 200,
            team: 'ai',
            range: 150,
            damage: 15,
            attackSpeed: 1000,
            lastAttack: 0,
            underConstruction: false
        });

        // AI initial units
        for (let i = 0; i < 3; i++) {
            this.entities.push({
                x: aiX + (i - 1) * 40,
                y: aiY + 100,
                width: 20,
                height: 20,
                type: 'villager',
                health: 25,
                maxHealth: 25,
                speed: 1,
                targetX: null,
                targetY: null,
                team: 'ai',
                carrying: null,
                carryAmount: 0,
                aiState: 'idle'
            });
        }

        // AI resources
        this.aiResources = {
            food: 200,
            wood: 200,
            stone: 100,
            gold: 100,
            population: 3,
            maxPopulation: 10
        };

        this.aiTimer = 0;
    }

    generateMap() {
        this.terrain = [];
        this.resourceNodes = [];

        // Generate terrain tiles
        const tileSize = 50;
        for (let x = 0; x < this.mapSize.width; x += tileSize) {
            for (let y = 0; y < this.mapSize.height; y += tileSize) {
                this.terrain.push({
                    x: x,
                    y: y,
                    size: tileSize,
                    type: Math.random() > 0.8 ? 'water' : 'grass'
                });
            }
        }

        // Generate resources near each Town Center
        this.generateResourcesNearTC(this.mapSize.width / 2, this.mapSize.height / 2); // Player TC
        this.generateResourcesNearTC(this.mapSize.width * 0.25, this.mapSize.height * 0.25); // AI TC

        // Generate additional forests around the map
        this.generateForests();

        // Generate scattered resources in neutral areas
        this.generateNeutralResources();
    }

    generateResourcesNearTC(tcX, tcY) {
        const resourceDistance = 150; // Distance from TC
        const spreadAngle = Math.PI / 4; // Spread resources in different directions

        // Berry bushes (food) - North
        const berryAngle = 0;
        const berryX = tcX + Math.cos(berryAngle) * resourceDistance;
        const berryY = tcY + Math.sin(berryAngle) * (resourceDistance - 50);
        for (let i = 0; i < 4; i++) {
            this.resourceNodes.push({
                x: berryX + (i % 2) * 30 - 15,
                y: berryY + Math.floor(i / 2) * 30 - 15,
                type: 'berry',
                amount: 150,
                maxAmount: 150
            });
        }

        // Gold mine - East
        const goldAngle = Math.PI / 2;
        const goldX = tcX + Math.cos(goldAngle) * resourceDistance;
        const goldY = tcY + Math.sin(goldAngle) * resourceDistance;
        for (let i = 0; i < 3; i++) {
            this.resourceNodes.push({
                x: goldX + (Math.random() - 0.5) * 40,
                y: goldY + (Math.random() - 0.5) * 40,
                type: 'gold',
                amount: 800,
                maxAmount: 800
            });
        }

        // Stone mine - South
        const stoneAngle = Math.PI;
        const stoneX = tcX + Math.cos(stoneAngle) * resourceDistance;
        const stoneY = tcY + Math.sin(stoneAngle) * resourceDistance;
        for (let i = 0; i < 3; i++) {
            this.resourceNodes.push({
                x: stoneX + (Math.random() - 0.5) * 40,
                y: stoneY + (Math.random() - 0.5) * 40,
                type: 'stone',
                amount: 600,
                maxAmount: 600
            });
        }

        // Forest (trees) - West
        const forestAngle = -Math.PI / 2;
        const forestX = tcX + Math.cos(forestAngle) * resourceDistance;
        const forestY = tcY + Math.sin(forestAngle) * resourceDistance;
        this.createForestPatch(forestX, forestY, 8);
    }

    createForestPatch(centerX, centerY, treeCount) {
        // Create a small forest cluster
        for (let i = 0; i < treeCount; i++) {
            const angle = (Math.PI * 2 * i) / treeCount;
            const radius = 30 + Math.random() * 20;
            this.resourceNodes.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius,
                type: 'tree',
                amount: 100,
                maxAmount: 100
            });
        }
    }

    generateForests() {
        // Generate additional forests around the map
        const forestCount = 8;
        for (let i = 0; i < forestCount; i++) {
            const x = Math.random() * this.mapSize.width;
            const y = Math.random() * this.mapSize.height;

            // Don't place forests too close to TCs
            const playerTCDist = Math.sqrt(Math.pow(x - this.mapSize.width/2, 2) +
                                         Math.pow(y - this.mapSize.height/2, 2));
            const aiTCDist = Math.sqrt(Math.pow(x - this.mapSize.width*0.25, 2) +
                                      Math.pow(y - this.mapSize.height*0.25, 2));

            if (playerTCDist > 300 && aiTCDist > 300) {
                this.createForestPatch(x, y, 5 + Math.floor(Math.random() * 5));
            }
        }
    }

    generateNeutralResources() {
        // Add some scattered neutral resources
        for (let i = 0; i < 10; i++) {
            const x = Math.random() * this.mapSize.width;
            const y = Math.random() * this.mapSize.height;

            // Don't place too close to TCs
            const playerTCDist = Math.sqrt(Math.pow(x - this.mapSize.width/2, 2) +
                                         Math.pow(y - this.mapSize.height/2, 2));
            const aiTCDist = Math.sqrt(Math.pow(x - this.mapSize.width*0.25, 2) +
                                      Math.pow(y - this.mapSize.height*0.25, 2));

            if (playerTCDist > 400 && aiTCDist > 400) {
                const resourceType = ['gold', 'stone'][Math.floor(Math.random() * 2)];

                // Create small clusters
                for (let j = 0; j < 2; j++) {
                    this.resourceNodes.push({
                        x: x + (Math.random() - 0.5) * 30,
                        y: y + (Math.random() - 0.5) * 30,
                        type: resourceType,
                        amount: 500,
                        maxAmount: 500
                    });
                }
            }
        }
    }

    spawnInitialUnits() {
        // Town Center
        this.buildings.push({
            x: this.mapSize.width / 2,
            y: this.mapSize.height / 2,
            width: 80,
            height: 80,
            type: 'townCenter',
            health: 500,
            maxHealth: 500,
            team: 'player'
        });

        // Initial villagers
        for (let i = 0; i < 3; i++) {
            const villagerConfig = GAME_CONFIG.units.villager;
            this.entities.push({
                x: this.mapSize.width / 2 + (i - 1) * 40,
                y: this.mapSize.height / 2 + 100,
                width: villagerConfig.width,
                height: villagerConfig.height,
                type: 'villager',
                health: villagerConfig.health,
                maxHealth: villagerConfig.maxHealth,
                speed: villagerConfig.speed,
                targetX: null,
                targetY: null,
                team: 'player',
                carrying: null,
                carryAmount: 0,
                lastResourceNode: null,
                gatheringTime: 0,
                gatheringTarget: null
            });
        }

        this.resources.population = 3;
    }

    setupControls() {
        // Minimap click handling
        const minimap = document.getElementById('minimap');
        minimap.addEventListener('click', (e) => {
            this.handleMinimapClick(e);
        });

        // Building buttons
        document.getElementById('build-house').addEventListener('click', () => {
            this.startBuildingMode('house');
        });

        document.getElementById('build-barracks').addEventListener('click', () => {
            this.startBuildingMode('barracks');
        });

        document.getElementById('build-farm').addEventListener('click', () => {
            this.startBuildingMode('farm');
        });

        document.getElementById('build-tower').addEventListener('click', () => {
            this.startBuildingMode('tower');
        });

        document.getElementById('train-villager').addEventListener('click', () => {
            this.trainUnit('villager');
        });

        document.getElementById('train-soldier').addEventListener('click', () => {
            const hasBarracks = this.buildings.some(b => b.type === 'barracks' && b.team === 'player' && !b.underConstruction);
            if (!hasBarracks) {
                alert('Build a Barracks first to train soldiers!');
            } else {
                this.trainUnit('soldier');
            }
        });
    }

    setupTouchControls() {
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            for (let touch of e.changedTouches) {
                this.touches.set(touch.identifier, {
                    x: touch.clientX,
                    y: touch.clientY,
                    startX: touch.clientX,
                    startY: touch.clientY,
                    startTime: Date.now()
                });
            }

            if (this.touches.size === 2) {
                const touches = Array.from(this.touches.values());
                this.lastTouchDistance = this.getDistance(touches[0], touches[1]);
            }
        });

        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            for (let touch of e.changedTouches) {
                if (this.touches.has(touch.identifier)) {
                    const t = this.touches.get(touch.identifier);
                    t.x = touch.clientX;
                    t.y = touch.clientY;
                }
            }

            if (this.touches.size === 1) {
                // Pan camera
                const touch = Array.from(this.touches.values())[0];
                const dx = touch.x - touch.startX;
                const dy = touch.y - touch.startY;
                this.camera.x -= dx / this.camera.zoom;
                this.camera.y -= dy / this.camera.zoom;
                touch.startX = touch.x;
                touch.startY = touch.y;
            } else if (this.touches.size === 2) {
                // Pinch zoom
                const touches = Array.from(this.touches.values());
                const distance = this.getDistance(touches[0], touches[1]);
                const scale = distance / this.lastTouchDistance;
                this.camera.zoom *= scale;
                this.camera.zoom = Math.max(0.5, Math.min(2, this.camera.zoom));
                this.lastTouchDistance = distance;
            }
        });

        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            for (let touch of e.changedTouches) {
                const t = this.touches.get(touch.identifier);
                if (t && Date.now() - t.startTime < 300 &&
                    Math.abs(t.x - t.startX) < 10 &&
                    Math.abs(t.y - t.startY) < 10) {
                    // Tap detected
                    this.handleTap(t.x, t.y);
                }
                this.touches.delete(touch.identifier);
            }
        });

        // Mouse controls for desktop
        this.canvas.addEventListener('click', (e) => {
            this.handleTap(e.clientX, e.clientY);
        });

        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const scale = e.deltaY > 0 ? 0.9 : 1.1;
            this.camera.zoom *= scale;
            this.camera.zoom = Math.max(0.5, Math.min(2, this.camera.zoom));
        });
    }

    getDistance(p1, p2) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    handleMinimapClick(e) {
        const minimap = document.getElementById('minimap');
        const rect = minimap.getBoundingClientRect();

        // Get click position relative to minimap
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        // Convert minimap coordinates to world coordinates
        const scale = Math.max(this.mapSize.width, this.mapSize.height) / 120;
        const worldX = clickX * scale;
        const worldY = clickY * scale;

        // If units are selected, move them to this location
        if (this.selectedEntities.length > 0) {
            for (let entity of this.selectedEntities) {
                if (entity.team === 'player') {
                    entity.targetX = worldX;
                    entity.targetY = worldY;
                    // Clear resource gathering state
                    entity.lastResourceNode = null;
                    entity.gatheringTime = 0;
                    entity.gatheringTarget = null;
                }
            }
        } else {
            // If no units selected, just move the camera
            this.camera.x = worldX - this.canvas.width / (2 * this.camera.zoom);
            this.camera.y = worldY - this.canvas.height / (2 * this.camera.zoom);

            // Keep camera in bounds
            this.camera.x = Math.max(0, Math.min(this.mapSize.width - this.canvas.width / this.camera.zoom, this.camera.x));
            this.camera.y = Math.max(0, Math.min(this.mapSize.height - this.canvas.height / this.camera.zoom, this.camera.y));
        }
    }

    handleTap(clientX, clientY) {
        // Convert client coordinates to canvas-relative coordinates
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const screenX = (clientX - rect.left) * scaleX;
        const screenY = (clientY - rect.top) * scaleY;

        // Check if clicking play again button
        if (this.gameOver && this.playAgainButton) {
            const btn = this.playAgainButton;
            if (screenX >= btn.x && screenX <= btn.x + btn.width &&
                screenY >= btn.y && screenY <= btn.y + btn.height) {
                this.resetGame();
                return;
            }
        }

        // Don't process clicks during game over
        if (this.gameOver) {
            return;
        }

        const worldPos = this.screenToWorld(screenX, screenY);
        const currentTime = Date.now();

        // Check for double-click/tap
        const timeDiff = currentTime - this.lastClickTime;
        const posDiff = Math.sqrt(
            Math.pow(screenX - this.lastClickPos.x, 2) +
            Math.pow(screenY - this.lastClickPos.y, 2)
        );

        const isDoubleClick = timeDiff < this.doubleClickDelay && posDiff < 50;

        if (this.buildingMode) {
            this.placeBuilding(worldPos.x, worldPos.y);
            return;
        }

        // Check if tapping on entity or building
        let clickedOnSomething = false;

        // Check entities first (units have priority over buildings)
        for (let entity of this.entities) {
            // Check if click is within entity's rectangle bounds
            if (this.isPointInEntity(worldPos.x, worldPos.y, entity)) {
                if (isDoubleClick && entity.type === 'soldier' && entity.team === 'player') {
                    // Double-click on soldier - select all soldiers on screen
                    this.selectAllSoldiersOnScreen();
                } else {
                    this.selectEntity(entity);
                }
                clickedOnSomething = true;
                break;
            }
        }

        // Check resource nodes if no entity was clicked
        if (!clickedOnSomething) {
            for (let resource of this.resourceNodes) {
                const resourceSize = resource.type === 'tree' ? 20 : 30;
                if (worldPos.x >= resource.x - resourceSize/2 &&
                    worldPos.x <= resource.x + resourceSize/2 &&
                    worldPos.y >= resource.y - resourceSize/2 &&
                    worldPos.y <= resource.y + resourceSize/2) {
                    // Clicked on a resource - send selected villagers to gather
                    if (this.selectedEntities.length > 0) {
                        for (let entity of this.selectedEntities) {
                            if (entity.type === 'villager' && entity.team === 'player') {
                                entity.targetX = resource.x;
                                entity.targetY = resource.y;
                                entity.lastResourceNode = resource;
                            }
                        }
                    }
                    clickedOnSomething = true;
                    break;
                }
            }
        }

        // Only move units if we didn't click on anything
        if (!clickedOnSomething) {
            // If double-click on empty space and we have soldiers selected, might select all
            if (isDoubleClick && this.selectedEntities.some(e => e.type === 'soldier')) {
                this.selectAllSoldiersOnScreen();
            } else if (this.selectedEntities.length > 0) {
                // Move selected units
                for (let entity of this.selectedEntities) {
                    if (entity.team === 'player') {
                        entity.targetX = worldPos.x;
                        entity.targetY = worldPos.y;
                        // Clear last resource node when manually commanding
                        entity.lastResourceNode = null;
                        entity.gatheringTime = 0;
                        entity.gatheringTarget = null;
                    }
                }
            }
        }

        // Update last click info
        this.lastClickTime = currentTime;
        this.lastClickPos = { x: screenX, y: screenY };
    }

    selectAllSoldiersOnScreen() {
        this.selectedEntities = [];

        for (let entity of this.entities) {
            if (entity.type === 'soldier' && entity.team === 'player') {
                // Check if entity is visible on screen
                const screenPos = this.worldToScreen(entity.x, entity.y);
                if (screenPos.x >= 0 && screenPos.x <= this.canvas.width &&
                    screenPos.y >= 0 && screenPos.y <= this.canvas.height) {
                    this.selectedEntities.push(entity);
                }
            }
        }
    }

    screenToWorld(screenX, screenY) {
        return {
            x: (screenX / this.camera.zoom) + this.camera.x,
            y: (screenY / this.camera.zoom) + this.camera.y
        };
    }

    worldToScreen(worldX, worldY) {
        return {
            x: (worldX - this.camera.x) * this.camera.zoom,
            y: (worldY - this.camera.y) * this.camera.zoom
        };
    }

    isPointInEntity(x, y, entity) {
        return x >= entity.x - entity.width/2 &&
               x <= entity.x + entity.width/2 &&
               y >= entity.y - entity.height/2 &&
               y <= entity.y + entity.height/2;
    }

    selectEntity(entity) {
        if (entity.team === 'player') {
            this.selectedEntities = [entity];
        }
    }

    startBuildingMode(type) {
        const cost = GAME_CONFIG.buildings[type]?.cost || {};
        if (this.canAfford(cost)) {
            this.buildingMode = type;
            this.buildingPreview = {
                type: type,
                width: type === 'farm' ? 60 : type === 'tower' ? 50 : 50,
                height: type === 'farm' ? 60 : type === 'tower' ? 50 : 50
            };
        } else {
            // Show what resources are needed
            let missing = [];
            for (let resource in cost) {
                if (this.resources[resource] < cost[resource]) {
                    missing.push(`${resource}: ${cost[resource] - this.resources[resource]} more`);
                }
            }
            alert(`Not enough resources! Need: ${missing.join(', ')}`);
        }
    }

    canAfford(cost) {
        for (let resource in cost) {
            if (this.resources[resource] < cost[resource]) {
                return false;
            }
        }
        return true;
    }

    placeBuilding(x, y) {
        if (!this.buildingMode) return;

        const buildingConfig = GAME_CONFIG.buildings[this.buildingMode];
        const cost = buildingConfig?.cost || {};
        if (this.canAfford(cost)) {
            // Deduct resources
            for (let resource in cost) {
                this.resources[resource] -= cost[resource];
            }

            // Create building
            const building = {
                x: x,
                y: y,
                width: this.buildingPreview.width,
                height: this.buildingPreview.height,
                type: this.buildingMode,
                health: 100,
                maxHealth: 100,
                team: 'player',
                constructionProgress: 0,
                underConstruction: true
            };

            // Add tower-specific properties
            if (this.buildingMode === 'tower') {
                const towerConfig = GAME_CONFIG.buildings.tower;
                building.health = towerConfig.health;
                building.maxHealth = towerConfig.maxHealth;
                building.range = towerConfig.range;
                building.damage = towerConfig.damage;
                building.attackSpeed = towerConfig.attackSpeed;
                building.lastAttack = 0;
            }

            this.buildings.push(building);

            if (this.buildingMode === 'house') {
                this.resources.maxPopulation += 5;
            }
        }

        this.buildingMode = null;
        this.buildingPreview = null;
    }

    trainUnit(type) {
        const unitConfig = GAME_CONFIG.units[type];
        if (!unitConfig) return;

        const cost = unitConfig.cost;
        if (this.canAfford(cost) && this.resources.population < this.resources.maxPopulation) {
            // Find town center or barracks
            const spawnBuilding = type === 'villager' ?
                this.buildings.find(b => b.type === 'townCenter' && b.team === 'player' && !b.underConstruction) :
                this.buildings.find(b => b.type === 'barracks' && b.team === 'player' && !b.underConstruction);

            if (spawnBuilding) {
                // Deduct resources
                for (let resource in cost) {
                    this.resources[resource] -= cost[resource];
                }

                // Create unit
                this.entities.push({
                    x: spawnBuilding.x + Math.random() * 40 - 20,
                    y: spawnBuilding.y + spawnBuilding.height/2 + 20,
                    width: unitConfig.width,
                    height: unitConfig.height,
                    type: type,
                    health: unitConfig.health,
                    maxHealth: unitConfig.maxHealth,
                    speed: unitConfig.speed,
                    targetX: null,
                    targetY: null,
                    team: 'player',
                    damage: unitConfig.damage || 0,
                    attackRange: unitConfig.attackRange || 0,
                    lastResourceNode: null,
                    gatheringTime: 0,
                    gatheringTarget: null
                });

                this.resources.population++;
            }
        }
    }

    update() {
        if (this.gameOver) {
            this.updateConfetti();
            return;
        }

        // Update projectiles
        this.updateProjectiles();

        // Check victory condition
        this.checkVictory();

        // Update entities
        for (let entity of this.entities) {
            if (entity.targetX !== null && entity.targetY !== null) {
                const dx = entity.targetX - entity.x;
                const dy = entity.targetY - entity.y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance > 5) {
                    entity.x += (dx / distance) * entity.speed;
                    entity.y += (dy / distance) * entity.speed;
                } else {
                    entity.targetX = null;
                    entity.targetY = null;
                }
            }

            // Villager resource gathering
            if (entity.type === 'villager' && !entity.carrying && entity.team === 'player') {
                const GATHERING_TIME_REQUIRED = 60; // About 1 second at 60 FPS

                // Check if at a farm
                let foundFarm = false;
                for (let building of this.buildings) {
                    if (building.type === 'farm' && building.team === 'player' && !building.underConstruction) {
                        const dist = this.getDistance(entity, building);
                        if (dist < 40) {
                            if (!building.foodAmount) {
                                building.foodAmount = 500; // Initialize farm food
                            }
                            if (building.foodAmount > 0) {
                                foundFarm = true;

                                // Start or continue gathering
                                if (entity.gatheringTarget !== building) {
                                    entity.gatheringTarget = building;
                                    entity.gatheringTime = 0;
                                }

                                entity.gatheringTime++;

                                // Complete gathering after delay
                                if (entity.gatheringTime >= GATHERING_TIME_REQUIRED) {
                                    building.foodAmount -= 10;
                                    entity.carrying = 'farm';
                                    entity.carryAmount = 10;
                                    entity.lastFarm = building;
                                    entity.gatheringTime = 0;
                                    entity.gatheringTarget = null;

                                    // Return to town center
                                    const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
                                    if (tc) {
                                        entity.targetX = tc.x;
                                        entity.targetY = tc.y;
                                    }
                                }
                                break;
                            }
                        }
                    }
                }

                // If not at farm, check resource nodes
                if (!foundFarm) {
                    for (let node of this.resourceNodes) {
                        const dist = this.getDistance(entity, node);
                        if (dist < 30 && node.amount > 0) {
                            // Start or continue gathering
                            if (entity.gatheringTarget !== node) {
                                entity.gatheringTarget = node;
                                entity.gatheringTime = 0;
                            }

                            entity.gatheringTime++;

                            // Complete gathering after delay
                            if (entity.gatheringTime >= GATHERING_TIME_REQUIRED) {
                                node.amount -= 10;
                                entity.carrying = node.type;
                                entity.carryAmount = 10;
                                entity.lastResourceNode = node;
                                entity.gatheringTime = 0;
                                entity.gatheringTarget = null;

                                // Return to town center
                                const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
                                if (tc) {
                                    entity.targetX = tc.x;
                                    entity.targetY = tc.y;
                                }
                            }
                            break;
                        }
                    }
                }

                // Reset gathering if moved away from target
                if (entity.gatheringTarget) {
                    const dist = this.getDistance(entity, entity.gatheringTarget);
                    const maxDist = entity.gatheringTarget.type === 'farm' ? 40 : 30;
                    if (dist > maxDist) {
                        entity.gatheringTime = 0;
                        entity.gatheringTarget = null;
                    }
                }
            }

            // Deposit resources and return to gathering
            if (entity.carrying && entity.team === 'player') {
                const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
                if (tc && this.getDistance(entity, tc) < 50) {
                    const resourceMap = {
                        'tree': 'wood',
                        'stone': 'stone',
                        'gold': 'gold',
                        'berry': 'food',
                        'farm': 'food'
                    };
                    this.resources[resourceMap[entity.carrying]] += entity.carryAmount;
                    entity.carrying = null;
                    entity.carryAmount = 0;

                    // Automatically return to gathering
                    if (entity.lastFarm && entity.lastFarm.foodAmount > 0) {
                        // Return to farm
                        entity.targetX = entity.lastFarm.x;
                        entity.targetY = entity.lastFarm.y;
                    } else if (entity.lastResourceNode && entity.lastResourceNode.amount > 0) {
                        // Return to resource node
                        entity.targetX = entity.lastResourceNode.x;
                        entity.targetY = entity.lastResourceNode.y;
                    }
                }
            }
        }

        // Update building construction
        for (let building of this.buildings) {
            if (building.underConstruction) {
                building.constructionProgress += 1;
                if (building.constructionProgress >= 100) {
                    building.underConstruction = false;
                }
            }
        }

        // Update AI
        this.updateAI();

        // Update UI
        this.updateUI();
    }

    updateAI() {
        this.aiTimer++;

        // Determine which resources AI needs most
        const aiNeeds = this.determineAIResourceNeeds();

        // AI villager behavior with intelligent resource gathering
        const aiVillagers = this.entities.filter(e => e.team === 'ai' && e.type === 'villager');

        // Assign villagers to different resources based on needs
        let villagerIndex = 0;
        for (let entity of aiVillagers) {
            // Simple resource gathering AI
            if (!entity.carrying && (!entity.targetX || entity.aiState === 'idle')) {
                // Determine which resource type this villager should gather
                const resourcePriorities = this.getAIResourcePriorities();
                const assignedType = resourcePriorities[villagerIndex % resourcePriorities.length];

                // Find nearest resource of the needed type
                let nearestNode = null;
                let nearestDist = Infinity;

                for (let node of this.resourceNodes) {
                    if (node.amount > 0) {
                        // Prioritize the assigned resource type but fall back to any if needed
                        const isPreferredType = node.type === assignedType ||
                                               (assignedType === 'food' && node.type === 'berry');
                        const dist = this.getDistance(entity, node);

                        if (isPreferredType && dist < 300) {
                            // Strongly prefer assigned type if within reasonable distance
                            if (dist < nearestDist) {
                                nearestDist = dist;
                                nearestNode = node;
                            }
                        } else if (!nearestNode && dist < nearestDist) {
                            // Fall back to any resource if preferred not found
                            nearestDist = dist;
                            nearestNode = node;
                        }
                    }
                }

                if (nearestNode) {
                    entity.targetX = nearestNode.x;
                    entity.targetY = nearestNode.y;
                    entity.aiState = 'gathering';
                    entity.assignedResource = nearestNode.type;
                }
            }
            villagerIndex++;

            // Gather resources
            if (!entity.carrying && entity.aiState === 'gathering') {
                for (let node of this.resourceNodes) {
                    const dist = this.getDistance(entity, node);
                    if (dist < 30 && node.amount > 0) {
                        node.amount -= 1;
                        entity.carrying = node.type;
                        entity.carryAmount = 10;

                        // Return to AI town center
                        const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
                        if (tc) {
                            entity.targetX = tc.x;
                            entity.targetY = tc.y;
                            entity.aiState = 'depositing';
                        }
                        break;
                    }
                }
            }

            // Deposit resources for AI
            if (entity.carrying && entity.aiState === 'depositing') {
                const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
                if (tc && this.getDistance(entity, tc) < 50) {
                    const resourceMap = {
                        'tree': 'wood',
                        'stone': 'stone',
                        'gold': 'gold',
                        'berry': 'food'
                    };
                    this.aiResources[resourceMap[entity.carrying]] += entity.carryAmount;
                    entity.carrying = null;
                    entity.carryAmount = 0;
                    entity.aiState = 'idle';
                }
            }
        }

        // AI building decisions (every 5 seconds)
        if (this.aiTimer % 300 === 0) {
            // Build house if needed
            if (this.aiResources.population >= this.aiResources.maxPopulation - 2 &&
                this.aiResources.wood >= 25) {
                this.aiResources.wood -= 25;
                this.aiResources.maxPopulation += 5;

                const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
                if (tc) {
                    this.buildings.push({
                        x: tc.x + Math.random() * 200 - 100,
                        y: tc.y + Math.random() * 200 - 100,
                        width: 50,
                        height: 50,
                        type: 'house',
                        health: 100,
                        maxHealth: 100,
                        team: 'ai',
                        constructionProgress: 0,
                        underConstruction: true
                    });
                }
            }

            // Build tower for defense (limit to 2 additional towers)
            const aiTowers = this.buildings.filter(b => b.type === 'tower' && b.team === 'ai');
            const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
            if (aiTowers.length < 3 &&
                this.aiResources.stone >= 100 &&
                this.aiResources.wood >= 50 &&
                tc) {
                this.aiResources.stone -= 100;
                this.aiResources.wood -= 50;

                // Place tower strategically around TC
                const angle = aiTowers.length * (Math.PI * 2 / 3);
                const distance = 150;

                this.buildings.push({
                    x: tc.x + Math.cos(angle) * distance,
                    y: tc.y + Math.sin(angle) * distance,
                    width: 50,
                    height: 50,
                    type: 'tower',
                    health: 200,
                    maxHealth: 200,
                    team: 'ai',
                    range: 150,
                    damage: 15,
                    attackSpeed: 1000,
                    lastAttack: 0,
                    constructionProgress: 0,
                    underConstruction: true
                });
            }

            // Train villager if resources allow
            if (this.aiResources.food >= 50 &&
                this.aiResources.population < this.aiResources.maxPopulation) {
                const tc2 = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
                if (tc2 && !tc2.underConstruction) {
                    this.aiResources.food -= 50;
                    this.aiResources.population++;

                    this.entities.push({
                        x: tc.x + Math.random() * 40 - 20,
                        y: tc.y + tc.height/2 + 20,
                        width: 20,
                        height: 20,
                        type: 'villager',
                        health: 25,
                        maxHealth: 25,
                        speed: 1,
                        targetX: null,
                        targetY: null,
                        team: 'ai',
                        carrying: null,
                        carryAmount: 0,
                        aiState: 'idle'
                    });
                }
            }

            // Build barracks and train soldiers for attack
            if (this.aiResources.wood >= 150 && this.aiResources.stone >= 50) {
                const hasBarracks = this.buildings.some(b => b.type === 'barracks' && b.team === 'ai');
                if (!hasBarracks) {
                    this.aiResources.wood -= 150;
                    this.aiResources.stone -= 50;

                    const tc = this.buildings.find(b => b.type === 'townCenter' && b.team === 'ai');
                    if (tc) {
                        this.buildings.push({
                            x: tc.x + 150,
                            y: tc.y,
                            width: 50,
                            height: 50,
                            type: 'barracks',
                            health: 100,
                            maxHealth: 100,
                            team: 'ai',
                            constructionProgress: 0,
                            underConstruction: true
                        });
                    }
                }
            }

            // Train soldiers
            if (this.aiResources.food >= 60 && this.aiResources.gold >= 20 &&
                this.aiResources.population < this.aiResources.maxPopulation) {
                const barracks = this.buildings.find(b => b.type === 'barracks' && b.team === 'ai' && !b.underConstruction);
                if (barracks) {
                    this.aiResources.food -= 60;
                    this.aiResources.gold -= 20;
                    this.aiResources.population++;

                    this.entities.push({
                        x: barracks.x + Math.random() * 40 - 20,
                        y: barracks.y + barracks.height/2 + 20,
                        width: GAME_CONFIG.units.soldier.width,
                        height: GAME_CONFIG.units.soldier.height,
                        type: 'soldier',
                        health: GAME_CONFIG.units.soldier.health,
                        maxHealth: GAME_CONFIG.units.soldier.maxHealth,
                        speed: GAME_CONFIG.units.soldier.speed,
                        targetX: null,
                        targetY: null,
                        team: 'ai',
                        damage: GAME_CONFIG.units.soldier.damage,
                        aiState: 'idle'
                    });
                }
            }
        }

        // AI soldier attack behavior (every 10 seconds)
        if (this.aiTimer % 600 === 0) {
            const aiSoldiers = this.entities.filter(e => e.team === 'ai' && e.type === 'soldier');
            const playerBuildings = this.buildings.filter(b => b.team === 'player');

            if (aiSoldiers.length > 2 && playerBuildings.length > 0) {
                // Attack player buildings
                const target = playerBuildings[Math.floor(Math.random() * playerBuildings.length)];
                for (let soldier of aiSoldiers) {
                    soldier.targetX = target.x + Math.random() * 40 - 20;
                    soldier.targetY = target.y + Math.random() * 40 - 20;
                    soldier.aiState = 'attacking';
                }
            }
        }

        // Handle combat for all soldiers
        this.updateCombat();
    }

    determineAIResourceNeeds() {
        // Analyze what resources the AI needs most
        const needs = {
            food: 0,
            wood: 0,
            stone: 0,
            gold: 0
        };

        // Basic needs assessment
        if (this.aiResources.food < 100) needs.food = 3;
        else if (this.aiResources.food < 200) needs.food = 2;
        else needs.food = 1;

        if (this.aiResources.wood < 100) needs.wood = 3;
        else if (this.aiResources.wood < 200) needs.wood = 2;
        else needs.wood = 1;

        if (this.aiResources.gold < 50) needs.gold = 3;
        else if (this.aiResources.gold < 100) needs.gold = 2;
        else needs.gold = 1;

        if (this.aiResources.stone < 50) needs.stone = 2;
        else needs.stone = 1;

        return needs;
    }

    getAIResourcePriorities() {
        // Create a balanced distribution of villager assignments
        const priorities = [];
        const needs = this.determineAIResourceNeeds();

        // Add resources to priority list based on their need level
        for (let i = 0; i < needs.food; i++) priorities.push('food');
        for (let i = 0; i < needs.wood; i++) priorities.push('tree');
        for (let i = 0; i < needs.gold; i++) priorities.push('gold');
        for (let i = 0; i < needs.stone; i++) priorities.push('stone');

        // If no specific needs, balance all resources
        if (priorities.length === 0) {
            priorities.push('food', 'tree', 'gold', 'stone');
        }

        // Shuffle for variety
        for (let i = priorities.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [priorities[i], priorities[j]] = [priorities[j], priorities[i]];
        }

        return priorities;
    }

    updateProjectiles() {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const projectile = this.projectiles[i];

            // Move projectile towards target
            const dx = projectile.targetX - projectile.x;
            const dy = projectile.targetY - projectile.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 5) {
                // Projectile hit the target
                if (projectile.target && projectile.target.health > 0) {
                    projectile.target.health -= projectile.damage;

                    // Check if target died
                    if (projectile.target.health <= 0) {
                        // Handle entity death
                        const entityIndex = this.entities.indexOf(projectile.target);
                        if (entityIndex > -1) {
                            if (projectile.target.team === 'player') {
                                this.resources.population--;
                            } else if (projectile.target.team === 'ai') {
                                this.aiResources.population--;
                            }
                            this.entities.splice(entityIndex, 1);
                        }
                    }
                }

                // Remove projectile
                this.projectiles.splice(i, 1);
            } else {
                // Move projectile
                const moveX = (dx / dist) * projectile.speed;
                const moveY = (dy / dist) * projectile.speed;
                projectile.x += moveX;
                projectile.y += moveY;

                // Update target position if it's an entity
                if (projectile.target && (this.entities.includes(projectile.target) || this.buildings.includes(projectile.target))) {
                    projectile.targetX = projectile.target.x;
                    projectile.targetY = projectile.target.y;
                }
            }
        }
    }

    updateCombat() {
        const ATTACK_RANGE = 50;
        const AGGRO_RANGE = 100; // Range at which soldiers auto-attack
        const currentTime = Date.now();

        // Update tower attacks
        for (let building of this.buildings) {
            if (building.type === 'tower' && !building.underConstruction && building.team) {
                // Find nearest enemy within range
                let nearestEnemy = null;
                let nearestDist = Infinity;

                for (let entity of this.entities) {
                    if (entity.team !== building.team) {
                        const dist = Math.sqrt(
                            Math.pow(entity.x - building.x, 2) +
                            Math.pow(entity.y - building.y, 2)
                        );
                        if (dist < building.range && dist < nearestDist) {
                            nearestEnemy = entity;
                            nearestDist = dist;
                        }
                    }
                }

                // Attack nearest enemy if found and cooldown is ready
                if (nearestEnemy && currentTime - building.lastAttack > building.attackSpeed) {
                    building.lastAttack = currentTime;

                    // Create a projectile
                    this.projectiles.push({
                        x: building.x,
                        y: building.y - 10, // Start from top of tower
                        targetX: nearestEnemy.x,
                        targetY: nearestEnemy.y,
                        target: nearestEnemy,
                        damage: building.damage,
                        speed: 5,
                        team: building.team,
                        type: 'arrow'
                    });
                }
            }
        }

        for (let entity of this.entities) {
            if (entity.type === 'soldier') {
                // Auto-attack logic for player soldiers
                if (entity.team === 'player' && !entity.targetX && !entity.targetY) {
                    // Look for nearby enemies to auto-attack
                    let nearestEnemy = null;
                    let nearestDist = Infinity;

                    // Check enemy units
                    for (let enemy of this.entities) {
                        if (enemy.team !== entity.team) {
                            const dist = this.getDistance(entity, enemy);
                            if (dist < AGGRO_RANGE && dist < nearestDist) {
                                nearestEnemy = enemy;
                                nearestDist = dist;
                            }
                        }
                    }

                    // Check enemy buildings if no units found
                    if (!nearestEnemy) {
                        for (let building of this.buildings) {
                            if (building.team !== entity.team) {
                                const dist = this.getDistance(entity, building);
                                if (dist < AGGRO_RANGE && dist < nearestDist) {
                                    nearestEnemy = building;
                                    nearestDist = dist;
                                }
                            }
                        }
                    }

                    // Move towards nearest enemy
                    if (nearestEnemy) {
                        entity.targetX = nearestEnemy.x;
                        entity.targetY = nearestEnemy.y;
                        entity.combatTarget = nearestEnemy;
                    }
                }

                // Update combat target position if it moved
                if (entity.combatTarget) {
                    // Check if target still exists
                    const targetExists = this.entities.includes(entity.combatTarget) ||
                                       this.buildings.includes(entity.combatTarget);

                    if (targetExists && entity.combatTarget.health > 0) {
                        entity.targetX = entity.combatTarget.x;
                        entity.targetY = entity.combatTarget.y;
                    } else {
                        entity.combatTarget = null;
                    }
                }

                // Deal damage to nearby enemies
                const enemies = this.entities.filter(e => e.team !== entity.team);
                for (let enemy of enemies) {
                    const dist = this.getDistance(entity, enemy);
                    if (dist < ATTACK_RANGE) {
                        // Stop moving when in attack range
                        if (entity.combatTarget === enemy) {
                            entity.targetX = null;
                            entity.targetY = null;
                        }

                        // Deal damage with attack animation timing
                        if (!entity.lastAttackTime || currentTime - entity.lastAttackTime > 500) {
                            const damagePerHit = entity.damage || GAME_CONFIG.units.soldier.damage;
                            enemy.health -= damagePerHit;
                            entity.lastAttackTime = currentTime;
                            entity.attackAnimationStart = currentTime;
                        }
                        entity.isAttacking = true;

                        if (enemy.health <= 0) {
                            const index = this.entities.indexOf(enemy);
                            if (index > -1) {
                                this.entities.splice(index, 1);
                                if (enemy.team === 'player') {
                                    this.resources.population--;
                                } else {
                                    this.aiResources.population--;
                                }
                                // Clear combat target if it was this enemy
                                if (entity.combatTarget === enemy) {
                                    entity.combatTarget = null;
                                }
                            }
                        }
                        break; // Only attack one target at a time
                    }
                }

                // Attack buildings if no units to attack
                if (!entity.isAttacking) {
                    const enemyBuildings = this.buildings.filter(b => b.team !== entity.team);
                    for (let building of enemyBuildings) {
                        const dist = this.getDistance(entity, building);
                        if (dist < ATTACK_RANGE) {
                            // Stop moving when in attack range
                            if (entity.combatTarget === building) {
                                entity.targetX = null;
                                entity.targetY = null;
                            }

                            // Attack buildings with animation timing
                            if (!entity.lastAttackTime || currentTime - entity.lastAttackTime > 500) {
                                const damagePerHit = entity.damage || GAME_CONFIG.units.soldier.damage;
                                building.health -= damagePerHit;
                                entity.lastAttackTime = currentTime;
                                entity.attackAnimationStart = currentTime;
                            }
                            entity.isAttacking = true;

                            if (building.health <= 0) {
                                const index = this.buildings.indexOf(building);
                                if (index > -1) {
                                    this.buildings.splice(index, 1);
                                    if (entity.combatTarget === building) {
                                        entity.combatTarget = null;
                                    }
                                }
                            }
                            break;
                        }
                    }
                }

                // Reset attack state only if not currently in animation
                if (entity.isAttacking) {
                    const currentTime = Date.now();
                    // Keep attacking flag active during animation
                    if (!entity.attackAnimationStart || currentTime - entity.attackAnimationStart > 300) {
                        entity.isAttacking = false;
                    }
                }
            }
        }
    }

    checkVictory() {
        // Check if all AI units and buildings are destroyed
        const aiUnits = this.entities.filter(e => e.team === 'ai');
        const aiBuildings = this.buildings.filter(b => b.team === 'ai');

        if (aiUnits.length === 0 && aiBuildings.length === 0 && !this.gameOver) {
            this.victory = true;
            this.gameOver = true;
            this.createConfetti();
        }

        // Check defeat condition (optional)
        const playerTC = this.buildings.find(b => b.type === 'townCenter' && b.team === 'player');
        if (!playerTC && !this.gameOver) {
            console.log('DEFEAT! Town Center destroyed - creating poop rain');
            this.victory = false;
            this.gameOver = true;
            this.createPoopRain();
        }
    }

    // Test function to manually trigger defeat - call from console with game.testDefeat()
    testDefeat() {
        console.log('Manually triggering defeat for testing');
        this.victory = false;
        this.gameOver = true;
        this.createPoopRain();
    }

    createConfetti() {
        // Create confetti particles that explode from center
        const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ffa500', '#ff69b4', '#40e0d0'];
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        for (let i = 0; i < 200; i++) {
            const angle = (Math.PI * 2 * i) / 200 + (Math.random() - 0.5) * 0.5;
            const speed = Math.random() * 8 + 4; // Slower initial speed

            this.confetti.push({
                x: centerX,
                y: centerY,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 8, // Stronger upward burst
                color: colors[Math.floor(Math.random() * colors.length)],
                size: Math.random() * 6 + 3,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.2,
                life: 1.0 // Add life for fade out
            });
        }
    }

    createPoopRain() {
        // Create falling spinning poop emojis
        console.log('Creating poop rain with 50 poop emojis!');
        const centerX = this.canvas.width / 2;
        const centerY = 0; // Start from top of screen

        for (let i = 0; i < 50; i++) {
            this.confetti.push({
                x: Math.random() * this.canvas.width,
                y: centerY - Math.random() * 200, // Start above screen
                vx: (Math.random() - 0.5) * 2, // Random horizontal drift
                vy: Math.random() * 3 + 2, // Downward velocity
                color: '#8B4513', // Brown color (not used for emoji)
                size: Math.random() * 10 + 20, // Larger size for poop
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.3, // Faster spinning
                life: 1.0,
                emoji: '💩' // Poop emoji
            });
        }
    }

    updateConfetti() {
        for (let i = this.confetti.length - 1; i >= 0; i--) {
            const particle = this.confetti[i];

            // Update position
            particle.x += particle.vx;
            particle.y += particle.vy;

            // Apply physics
            if (particle.emoji) {
                // Poop physics - stronger gravity, less air resistance
                particle.vx *= 0.98;
                particle.vy += 0.3; // Stronger gravity for falling
            } else {
                // Confetti physics - light and floaty
                particle.vx *= 0.99; // Very light air resistance
                particle.vy *= 0.99;
                particle.vy += 0.05; // Very light gravity for floating effect
            }
            particle.rotation += particle.rotationSpeed;

            // Fade out much slower
            particle.life -= 0.003;

            // Remove particles that are faded or off screen
            if (particle.life <= 0 ||
                particle.y > this.canvas.height + 50 ||
                particle.x < -50 ||
                particle.x > this.canvas.width + 50) {
                this.confetti.splice(i, 1);
            }
        }
    }

    resetGame() {
        // Clear all game state
        this.entities = [];
        this.buildings = [];
        this.selectedEntities = [];
        this.resourceNodes = [];
        this.terrain = [];
        this.confetti = [];

        this.resources = {
            food: 200,
            wood: 200,
            stone: 150,
            gold: 100,
            population: 0,
            maxPopulation: 10
        };

        this.aiResources = {
            food: 200,
            wood: 200,
            stone: 100,
            gold: 100,
            population: 0,
            maxPopulation: 10
        };

        this.gameOver = false;
        this.victory = false;
        this.aiTimer = 0;

        // Re-initialize the game
        this.spawnInitialUnits();
        this.generateMap();
        this.initAI();
    }

    updateUI() {
        document.getElementById('food').textContent = Math.floor(this.resources.food);
        document.getElementById('wood').textContent = Math.floor(this.resources.wood);
        document.getElementById('stone').textContent = Math.floor(this.resources.stone);
        document.getElementById('gold').textContent = Math.floor(this.resources.gold);
        document.getElementById('population').textContent = `${this.resources.population}/${this.resources.maxPopulation}`;

        // Update button states based on affordability
        const costs = {
            'build-house': { wood: 25 },
            'build-barracks': { wood: 150, stone: 50 },
            'build-farm': { wood: 60 },
            'train-villager': { food: 50 },
            'train-soldier': { food: 60, gold: 20 }
        };

        for (let buttonId in costs) {
            const button = document.getElementById(buttonId);
            if (button) {
                const canAfford = this.canAfford(costs[buttonId]);
                const hasPopSpace = !buttonId.startsWith('train') ||
                                  this.resources.population < this.resources.maxPopulation;

                button.disabled = !canAfford || !hasPopSpace;
                button.style.opacity = (canAfford && hasPopSpace) ? '1' : '0.5';

                // Special check for soldier training
                if (buttonId === 'train-soldier') {
                    const hasBarracks = this.buildings.some(b =>
                        b.type === 'barracks' && b.team === 'player' && !b.underConstruction
                    );
                    button.disabled = !canAfford || !hasPopSpace || !hasBarracks;
                    button.style.opacity = (canAfford && hasPopSpace && hasBarracks) ? '1' : '0.5';
                }
            }
        }
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Reset any shadow settings from previous frame
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        this.ctx.shadowOffsetX = 0;
        this.ctx.shadowOffsetY = 0;

        this.ctx.save();
        this.ctx.scale(this.camera.zoom, this.camera.zoom);
        this.ctx.translate(-this.camera.x, -this.camera.y);

        // Render terrain
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        for (let tile of this.terrain) {
            this.ctx.fillStyle = tile.type === 'water' ? '#4a90e2' : '#7cb342';
            this.ctx.fillRect(tile.x, tile.y, tile.size, tile.size);
        }

        // Render resource nodes
        for (let node of this.resourceNodes) {
            if (node.amount <= 0) continue;

            const colors = {
                'tree': '#2e7d32',
                'stone': '#757575',
                'gold': '#ffd700',
                'berry': '#e91e63'
            };

            this.ctx.fillStyle = colors[node.type];
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, 15, 0, Math.PI * 2);
            this.ctx.fill();

            // Resource amount indicator
            this.ctx.fillStyle = 'white';
            this.ctx.font = '10px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(Math.floor(node.amount), node.x, node.y + 25);
        }

        // Render buildings
        for (let building of this.buildings) {
            if (building.underConstruction) {
                this.ctx.globalAlpha = 0.5;
            }

            const colors = {
                'townCenter': building.team === 'player' ? '#8d6e63' : '#5d4037',
                'house': building.team === 'player' ? '#795548' : '#4e342e',
                'barracks': building.team === 'player' ? '#616161' : '#424242',
                'farm': building.team === 'player' ? '#689f38' : '#558b2f',
                'tower': building.team === 'player' ? '#757575' : '#424242'
            };

            this.ctx.fillStyle = colors[building.type] || '#666666';

            // Draw tower as a circle with a square base
            if (building.type === 'tower') {
                // Square base
                this.ctx.fillRect(
                    building.x - building.width/2,
                    building.y - building.height/2,
                    building.width,
                    building.height
                );
                // Circular top
                this.ctx.beginPath();
                this.ctx.arc(building.x, building.y, building.width/3, 0, Math.PI * 2);
                this.ctx.fill();

                // Draw range indicator when tower is selected or under construction
                if (building.underConstruction) {
                    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                    this.ctx.lineWidth = 1;
                    this.ctx.beginPath();
                    this.ctx.arc(building.x, building.y, building.range, 0, Math.PI * 2);
                    this.ctx.stroke();
                }
            } else {
                this.ctx.fillRect(
                    building.x - building.width/2,
                    building.y - building.height/2,
                    building.width,
                    building.height
                );
            }

            // Team flag
            this.ctx.fillStyle = building.team === 'player' ? '#00ff00' : '#ff0000';
            this.ctx.fillRect(
                building.x - 5,
                building.y - building.height/2 - 15,
                10,
                10
            );

            // Health bar
            if (building.health < building.maxHealth) {
                this.ctx.fillStyle = 'red';
                this.ctx.fillRect(
                    building.x - building.width/2,
                    building.y - building.height/2 - 10,
                    building.width * (building.health / building.maxHealth),
                    5
                );
            }

            // Construction progress
            if (building.underConstruction) {
                this.ctx.fillStyle = 'yellow';
                this.ctx.fillRect(
                    building.x - building.width/2,
                    building.y + building.height/2 + 5,
                    building.width * (building.constructionProgress / 100),
                    5
                );
            }

            // Farm food indicator
            if (building.type === 'farm' && building.foodAmount !== undefined) {
                this.ctx.fillStyle = 'white';
                this.ctx.font = '10px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText(`🌾 ${Math.floor(building.foodAmount)}`, building.x, building.y);
            }

            this.ctx.globalAlpha = 1;
        }

        // Render entities
        for (let entity of this.entities) {
            // All player units are blue, all enemy units are red
            this.ctx.fillStyle = entity.team === 'player' ? '#2196f3' : '#f44336';

            if (entity.type === 'villager') {
                // Draw villagers as circles with black outline
                this.ctx.beginPath();
                this.ctx.arc(entity.x, entity.y, entity.width/2, 0, Math.PI * 2);
                this.ctx.fill();
                // Black outline
                this.ctx.strokeStyle = '#000000';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            } else if (entity.type === 'soldier') {
                // Draw soldiers as triangles with black outline
                this.ctx.beginPath();
                this.ctx.moveTo(entity.x, entity.y - entity.height/2);
                this.ctx.lineTo(entity.x - entity.width/2, entity.y + entity.height/2);
                this.ctx.lineTo(entity.x + entity.width/2, entity.y + entity.height/2);
                this.ctx.closePath();
                this.ctx.fill();
                // Black outline
                this.ctx.strokeStyle = '#000000';
                this.ctx.lineWidth = 2;
                this.ctx.stroke();
            } else {
                // Default rectangle for other entity types
                this.ctx.fillRect(
                    entity.x - entity.width/2,
                    entity.y - entity.height/2,
                    entity.width,
                    entity.height
                );
                // Black outline
                this.ctx.strokeStyle = '#000000';
                this.ctx.lineWidth = 2;
                this.ctx.strokeRect(
                    entity.x - entity.width/2,
                    entity.y - entity.height/2,
                    entity.width,
                    entity.height
                );
            }

            // Health bar
            this.ctx.fillStyle = '#4caf50';
            this.ctx.fillRect(
                entity.x - entity.width/2,
                entity.y - entity.height/2 - 8,
                entity.width * (entity.health / entity.maxHealth),
                3
            );

            // Selection indicator
            if (this.selectedEntities.includes(entity)) {
                this.ctx.strokeStyle = 'yellow';
                this.ctx.lineWidth = 2;
                if (entity.type === 'villager') {
                    // Circle selection for villagers
                    this.ctx.beginPath();
                    this.ctx.arc(entity.x, entity.y, entity.width/2 + 4, 0, Math.PI * 2);
                    this.ctx.stroke();
                } else if (entity.type === 'soldier') {
                    // Triangle selection for soldiers
                    this.ctx.beginPath();
                    this.ctx.moveTo(entity.x, entity.y - entity.height/2 - 4);
                    this.ctx.lineTo(entity.x - entity.width/2 - 4, entity.y + entity.height/2 + 4);
                    this.ctx.lineTo(entity.x + entity.width/2 + 4, entity.y + entity.height/2 + 4);
                    this.ctx.closePath();
                    this.ctx.stroke();
                } else {
                    this.ctx.strokeRect(
                        entity.x - entity.width/2 - 2,
                        entity.y - entity.height/2 - 2,
                        entity.width + 4,
                        entity.height + 4
                    );
                }
            }

            // Carrying indicator
            if (entity.carrying) {
                this.ctx.fillStyle = 'white';
                this.ctx.font = '10px Arial';
                this.ctx.textAlign = 'center';
                const carryText = entity.carrying === 'farm' ? 'food' : entity.carrying;
                this.ctx.fillText(carryText, entity.x, entity.y - 15);
            }

            // Combat animation for soldiers
            if (entity.type === 'soldier' && entity.isAttacking) {
                this.ctx.fillStyle = '#ff0000';
                this.ctx.font = '16px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('⚔️', entity.x, entity.y - 25);

                // Show attack animation with pulsing effect
                const currentTime = Date.now();
                const timeSinceAttack = entity.attackAnimationStart ? currentTime - entity.attackAnimationStart : 0;

                if (timeSinceAttack < 300) {
                    // Animated sword swing
                    const scale = 1 + Math.sin(timeSinceAttack * 0.05) * 0.3;
                    this.ctx.save();
                    this.ctx.translate(entity.x, entity.y - 25);
                    this.ctx.scale(scale, scale);
                    this.ctx.fillStyle = '#ffff00';
                    this.ctx.fillText('⚔️', 0, 0);
                    this.ctx.restore();

                    // Attack flash effect
                    this.ctx.strokeStyle = `rgba(255, 255, 0, ${1 - timeSinceAttack / 300})`;
                    this.ctx.lineWidth = 2;
                    this.ctx.beginPath();
                    this.ctx.arc(entity.x, entity.y, 25 + timeSinceAttack * 0.1, 0, Math.PI * 2);
                    this.ctx.stroke();
                }
            }

            // Show target line for soldiers with combat targets
            if (entity.combatTarget && entity.type === 'soldier') {
                this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.3)';
                this.ctx.lineWidth = 1;
                this.ctx.setLineDash([5, 5]);
                this.ctx.beginPath();
                this.ctx.moveTo(entity.x, entity.y);
                this.ctx.lineTo(entity.combatTarget.x, entity.combatTarget.y);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
            }
        }

        // Render projectiles
        for (let projectile of this.projectiles) {
            if (projectile.type === 'arrow') {
                // Calculate arrow rotation
                const dx = projectile.targetX - projectile.x;
                const dy = projectile.targetY - projectile.y;
                const angle = Math.atan2(dy, dx);

                this.ctx.save();
                this.ctx.translate(projectile.x, projectile.y);
                this.ctx.rotate(angle);

                // Draw arrow shaft
                this.ctx.strokeStyle = '#8B4513';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(-8, 0);
                this.ctx.lineTo(8, 0);
                this.ctx.stroke();

                // Draw arrow head
                this.ctx.fillStyle = '#696969';
                this.ctx.beginPath();
                this.ctx.moveTo(8, 0);
                this.ctx.lineTo(4, -3);
                this.ctx.lineTo(4, 3);
                this.ctx.closePath();
                this.ctx.fill();

                // Draw fletching
                this.ctx.fillStyle = '#FF0000';
                this.ctx.beginPath();
                this.ctx.moveTo(-8, 0);
                this.ctx.lineTo(-6, -2);
                this.ctx.lineTo(-6, 2);
                this.ctx.closePath();
                this.ctx.fill();

                this.ctx.restore();
            }
        }

        // Building preview
        if (this.buildingPreview) {
            let clientX = 0, clientY = 0;
            if (this.touches.size > 0) {
                const touch = Array.from(this.touches.values())[0];
                clientX = touch.x;
                clientY = touch.y;
            }

            // Convert client to canvas coordinates
            const rect = this.canvas.getBoundingClientRect();
            const screenX = (clientX - rect.left) * (this.canvas.width / rect.width);
            const screenY = (clientY - rect.top) * (this.canvas.height / rect.height);

            const mousePos = this.screenToWorld(screenX, screenY);

            this.ctx.globalAlpha = 0.5;
            this.ctx.fillStyle = '#4caf50';
            this.ctx.fillRect(
                mousePos.x - this.buildingPreview.width/2,
                mousePos.y - this.buildingPreview.height/2,
                this.buildingPreview.width,
                this.buildingPreview.height
            );
            this.ctx.globalAlpha = 1;
        }

        this.ctx.restore();

        // Render confetti if game is over
        if (this.gameOver && this.victory) {
            this.renderConfetti();
            this.renderVictoryScreen();
        } else if (this.gameOver && !this.victory) {
            this.renderDefeatScreen();
        }

        // Render minimap
        this.renderMinimap();
    }

    renderConfetti() {
        this.ctx.save();
        // Explicitly disable all shadow effects for confetti
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        this.ctx.shadowOffsetX = 0;
        this.ctx.shadowOffsetY = 0;

        for (let particle of this.confetti) {
            this.ctx.save();
            this.ctx.translate(particle.x, particle.y);
            this.ctx.rotate(particle.rotation);
            this.ctx.globalAlpha = particle.life; // Fade based on life

            if (particle.emoji) {
                // Render emoji (for poop effect)
                this.ctx.font = particle.size + 'px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText(particle.emoji, 0, 0);
            } else {
                // Render colored rectangle (for confetti)
                this.ctx.fillStyle = particle.color;
                this.ctx.fillRect(-particle.size/2, -particle.size/2, particle.size, particle.size);

                // Add a shimmer effect
                this.ctx.fillStyle = 'rgba(255, 255, 255, ' + (particle.life * 0.5) + ')';
                this.ctx.fillRect(-particle.size/4, -particle.size/4, particle.size/2, particle.size/2);
            }
            this.ctx.restore();
        }
        this.ctx.restore();
    }

    renderVictoryScreen() {
        // Victory text
        this.ctx.fillStyle = '#ffd700';
        this.ctx.font = 'bold 48px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.shadowColor = 'transparent';  // Remove shadow
        this.ctx.shadowBlur = 0;
        this.ctx.fillText('🏆 VICTORY! 🏆', this.canvas.width / 2, this.canvas.height / 2 - 50);

        // Sub text
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '24px Arial';
        this.ctx.fillText('You have defeated all enemies!', this.canvas.width / 2, this.canvas.height / 2);

        // Play again button
        this.renderPlayAgainButton();
    }

    renderDefeatScreen() {
        // Defeat text
        this.ctx.fillStyle = '#ff0000';
        this.ctx.font = 'bold 48px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.shadowColor = 'transparent';  // Remove shadow
        this.ctx.shadowBlur = 0;
        this.ctx.fillText('DEFEAT', this.canvas.width / 2, this.canvas.height / 2 - 50);

        // Sub text
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '24px Arial';
        this.ctx.fillText('Your Town Center was destroyed', this.canvas.width / 2, this.canvas.height / 2);

        // Play again button
        this.renderPlayAgainButton();
    }

    renderPlayAgainButton() {
        const buttonWidth = 200;
        const buttonHeight = 60;
        const buttonX = (this.canvas.width - buttonWidth) / 2;
        const buttonY = this.canvas.height / 2 + 50;

        // Store button position for click detection
        this.playAgainButton = {
            x: buttonX,
            y: buttonY,
            width: buttonWidth,
            height: buttonHeight
        };

        // Draw button
        this.ctx.fillStyle = '#4caf50';
        this.ctx.fillRect(buttonX, buttonY, buttonWidth, buttonHeight);

        // Button border
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(buttonX, buttonY, buttonWidth, buttonHeight);

        // Button text
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 24px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('Play Again', buttonX + buttonWidth/2, buttonY + buttonHeight/2 + 8);
    }

    renderMinimap() {
        const minimapCanvas = document.createElement('canvas');
        minimapCanvas.width = 120;
        minimapCanvas.height = 120;
        const minimapCtx = minimapCanvas.getContext('2d');

        const scale = 120 / Math.max(this.mapSize.width, this.mapSize.height);

        // Background
        minimapCtx.fillStyle = '#2a2a2a';
        minimapCtx.fillRect(0, 0, 120, 120);

        // Buildings
        minimapCtx.fillStyle = '#ffffff';
        for (let building of this.buildings) {
            minimapCtx.fillRect(
                building.x * scale - 2,
                building.y * scale - 2,
                4,
                4
            );
        }

        // Units
        for (let entity of this.entities) {
            // Use team colors: blue for player, red for enemy
            minimapCtx.fillStyle = entity.team === 'player' ? '#2196f3' : '#f44336';
            minimapCtx.fillRect(
                entity.x * scale - 1,
                entity.y * scale - 1,
                2,
                2
            );
        }

        // Camera viewport
        minimapCtx.strokeStyle = 'yellow';
        minimapCtx.strokeRect(
            this.camera.x * scale,
            this.camera.y * scale,
            (this.canvas.width / this.camera.zoom) * scale,
            (this.canvas.height / this.camera.zoom) * scale
        );

        const minimap = document.getElementById('minimap');
        minimap.style.backgroundImage = `url(${minimapCanvas.toDataURL()})`;
        minimap.style.backgroundSize = 'cover';
    }

    gameLoop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// Start game only if we're in a browser environment
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    // Wait for the page to fully load before starting the game
    window.addEventListener('DOMContentLoaded', () => {
        try {
            console.log('Initializing game...');

            if (typeof GAME_CONFIG === 'undefined') {
                console.error('GAME_CONFIG is not defined. Check that gameConfig.js is loaded properly.');
                alert('Game configuration not loaded. Please refresh the page.');
                return;
            }

            console.log('GAME_CONFIG loaded:', GAME_CONFIG);

            const canvas = document.getElementById('gameCanvas');
            if (!canvas) {
                console.error('Canvas element not found in DOM');
                return;
            }

            console.log('Canvas found, creating game instance...');
            const game = new Game();
            console.log('Game created successfully!');

            // Make game accessible for debugging
            window.gameInstance = game;

        } catch (error) {
            console.error('Failed to initialize game:', error);
            console.error('Stack trace:', error.stack);
            alert('Failed to start game. Check console for details.');
        }
    });
}