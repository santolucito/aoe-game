#!/usr/bin/env node

/**
 * Batch Game Simulator
 * Run multiple headless games to test balance and collect statistics
 */

const fs = require('fs');
const { fork } = require('child_process');

class BatchSimulator {
    constructor(options = {}) {
        this.options = {
            games: options.games || 10,
            parallel: options.parallel || 1,
            maxTurns: options.maxTurns || 1000,
            configOverrides: options.configOverrides || {},
            ...options
        };

        this.results = [];
        this.gamesCompleted = 0;
        this.gamesRunning = 0;
        this.startTime = Date.now();
    }

    async run() {
        console.log('🎮 Batch Simulation Starting');
        console.log('=============================');
        console.log(`Games to run: ${this.options.games}`);
        console.log(`Parallel games: ${this.options.parallel}`);
        console.log(`Max turns per game: ${this.options.maxTurns}\n`);

        // Apply config overrides if specified
        if (Object.keys(this.options.configOverrides).length > 0) {
            this.applyConfigOverrides();
        }

        // Run games
        const promises = [];
        for (let i = 0; i < this.options.games; i++) {
            if (this.gamesRunning >= this.options.parallel) {
                await this.waitForSlot();
            }
            promises.push(this.runSingleGame(i + 1));
        }

        await Promise.all(promises);
        this.showResults();
    }

    waitForSlot() {
        return new Promise((resolve) => {
            const checkSlot = setInterval(() => {
                if (this.gamesRunning < this.options.parallel) {
                    clearInterval(checkSlot);
                    resolve();
                }
            }, 100);
        });
    }

    runSingleGame(gameNumber) {
        return new Promise((resolve) => {
            this.gamesRunning++;
            const startTime = Date.now();

            console.log(`[Game ${gameNumber}] Starting...`);

            // Mock headless runner inline to avoid forking issues
            this.runHeadlessGame(gameNumber, (result) => {
                const duration = (Date.now() - startTime) / 1000;

                this.results.push({
                    game: gameNumber,
                    winner: result.winner,
                    turns: result.turns,
                    duration: duration,
                    finalState: result.finalState
                });

                this.gamesRunning--;
                this.gamesCompleted++;

                console.log(`[Game ${gameNumber}] Complete - ${result.winner} in ${result.turns} turns (${duration.toFixed(1)}s)`);

                resolve();
            });
        });
    }

    runHeadlessGame(gameNumber, callback) {
        // Load game files
        const configCode = fs.readFileSync('gameConfig.js', 'utf8');
        eval(configCode);

        // Apply any config overrides
        if (this.options.configOverrides) {
            this.mergeConfig(GAME_CONFIG, this.options.configOverrides);
        }

        const gameCode = fs.readFileSync('game.js', 'utf8');

        // Mock environment
        global.document = {
            getElementById: () => ({
                addEventListener: () => {},
                getContext: () => this.createMockContext(),
                getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }),
                width: 1920,
                height: 1080,
                style: {},
                textContent: '',
                disabled: false,
                innerHTML: ''
            }),
            createElement: () => ({
                getContext: () => this.createMockContext(),
                toDataURL: () => 'data:image/png;base64,mock',
                width: 120,
                height: 120,
                style: {}
            })
        };

        global.window = {
            innerWidth: 1920,
            innerHeight: 1080,
            addEventListener: () => {},
            requestAnimationFrame: (cb) => setImmediate(cb),
            alert: () => {}
        };

        eval(gameCode);

        // Create and run game
        const game = new Game();
        let turn = 0;
        const maxTurns = this.options.maxTurns;

        const runTurn = () => {
            if (turn >= maxTurns || game.gameOver) {
                const winner = game.victory ? 'Player' : (game.gameOver ? 'AI' : 'Draw');
                const playerUnits = game.entities.filter(e => e.team === 'player').length;
                const aiUnits = game.entities.filter(e => e.team === 'ai').length;
                const playerBuildings = game.buildings.filter(b => b.team === 'player').length;
                const aiBuildings = game.buildings.filter(b => b.team === 'ai').length;

                callback({
                    winner: winner,
                    turns: turn,
                    finalState: {
                        playerUnits,
                        aiUnits,
                        playerBuildings,
                        aiBuildings
                    }
                });
                return;
            }

            turn++;
            game.update();
            setImmediate(runTurn);
        };

        runTurn();
    }

    createMockContext() {
        return {
            clearRect: () => {},
            save: () => {},
            restore: () => {},
            scale: () => {},
            translate: () => {},
            fillRect: () => {},
            strokeRect: () => {},
            beginPath: () => {},
            arc: () => {},
            fill: () => {},
            stroke: () => {},
            moveTo: () => {},
            lineTo: () => {},
            closePath: () => {},
            fillText: () => {},
            strokeText: () => {},
            setLineDash: () => {},
            globalAlpha: 1,
            fillStyle: '',
            strokeStyle: '',
            lineWidth: 1,
            font: '',
            textAlign: '',
            shadowColor: '',
            shadowBlur: 0,
            shadowOffsetX: 0,
            shadowOffsetY: 0
        };
    }

    mergeConfig(target, source) {
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                if (!target[key]) target[key] = {};
                this.mergeConfig(target[key], source[key]);
            } else {
                target[key] = source[key];
            }
        }
    }

    applyConfigOverrides() {
        console.log('Applying config overrides:');
        console.log(JSON.stringify(this.options.configOverrides, null, 2));
        console.log();
    }

    showResults() {
        const totalDuration = (Date.now() - this.startTime) / 1000;

        console.log('\n================================');
        console.log('📊 Batch Simulation Results');
        console.log('================================');
        console.log(`Total games: ${this.options.games}`);
        console.log(`Total time: ${totalDuration.toFixed(1)}s`);
        console.log(`Average time per game: ${(totalDuration / this.options.games).toFixed(1)}s\n`);

        // Calculate statistics
        const stats = {
            playerWins: 0,
            aiWins: 0,
            draws: 0,
            avgTurns: 0,
            minTurns: Infinity,
            maxTurns: 0,
            avgPlayerUnits: 0,
            avgAIUnits: 0
        };

        for (const result of this.results) {
            if (result.winner === 'Player') stats.playerWins++;
            else if (result.winner === 'AI') stats.aiWins++;
            else stats.draws++;

            stats.avgTurns += result.turns;
            stats.minTurns = Math.min(stats.minTurns, result.turns);
            stats.maxTurns = Math.max(stats.maxTurns, result.turns);
            stats.avgPlayerUnits += result.finalState.playerUnits;
            stats.avgAIUnits += result.finalState.aiUnits;
        }

        stats.avgTurns /= this.results.length;
        stats.avgPlayerUnits /= this.results.length;
        stats.avgAIUnits /= this.results.length;

        console.log('Win Statistics:');
        console.log(`  Player wins: ${stats.playerWins} (${(stats.playerWins/this.options.games*100).toFixed(1)}%)`);
        console.log(`  AI wins: ${stats.aiWins} (${(stats.aiWins/this.options.games*100).toFixed(1)}%)`);
        console.log(`  Draws: ${stats.draws} (${(stats.draws/this.options.games*100).toFixed(1)}%)`);

        console.log('\nGame Length:');
        console.log(`  Average: ${stats.avgTurns.toFixed(0)} turns`);
        console.log(`  Shortest: ${stats.minTurns} turns`);
        console.log(`  Longest: ${stats.maxTurns} turns`);

        console.log('\nAverage Final State:');
        console.log(`  Player units: ${stats.avgPlayerUnits.toFixed(1)}`);
        console.log(`  AI units: ${stats.avgAIUnits.toFixed(1)}`);

        // Save results to file
        const resultsFile = `simulation-results-${Date.now()}.json`;
        fs.writeFileSync(resultsFile, JSON.stringify({
            options: this.options,
            stats: stats,
            results: this.results
        }, null, 2));

        console.log(`\n💾 Detailed results saved to: ${resultsFile}`);
    }
}

// Parse command line arguments
const args = process.argv.slice(2);
const options = {};

for (let i = 0; i < args.length; i++) {
    switch(args[i]) {
        case '--games':
        case '-g':
            options.games = parseInt(args[++i]);
            break;
        case '--parallel':
        case '-p':
            options.parallel = parseInt(args[++i]);
            break;
        case '--turns':
        case '-t':
            options.maxTurns = parseInt(args[++i]);
            break;
        case '--config':
        case '-c':
            // Parse JSON config overrides
            try {
                options.configOverrides = JSON.parse(args[++i]);
            } catch (e) {
                console.error('Invalid JSON for config overrides');
                process.exit(1);
            }
            break;
        case '--help':
        case '-h':
            console.log('Usage: node batch-simulator.js [options]');
            console.log('Options:');
            console.log('  -g, --games <n>      Number of games to simulate (default: 10)');
            console.log('  -p, --parallel <n>   Number of parallel games (default: 1)');
            console.log('  -t, --turns <n>      Max turns per game (default: 1000)');
            console.log('  -c, --config <json>  Config overrides as JSON');
            console.log('  -h, --help           Show this help message');
            console.log('\nExamples:');
            console.log('  node batch-simulator.js -g 100        # Run 100 games');
            console.log('  node batch-simulator.js -g 50 -p 5    # Run 50 games, 5 at a time');
            console.log('  node batch-simulator.js -c \'{"units":{"soldier":{"damage":50}}}\'');
            process.exit(0);
        default:
            console.warn(`Unknown option: ${args[i]}`);
    }
}

// Run the simulation
const simulator = new BatchSimulator(options);
simulator.run();