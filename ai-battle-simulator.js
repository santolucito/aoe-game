#!/usr/bin/env node

/**
 * AI Battle Simulator
 * Run multiple AI vs AI games to test balance
 */

const fs = require('fs');
const { spawn } = require('child_process');

class AIBattleSimulator {
    constructor(options = {}) {
        this.options = {
            games: options.games || 100,
            parallel: options.parallel || 5,
            maxTurns: options.maxTurns || 5000,
            ...options
        };

        this.results = [];
        this.gamesCompleted = 0;
        this.gamesRunning = 0;
        this.startTime = Date.now();
    }

    async run() {
        console.log('⚔️ AI Battle Simulator');
        console.log('======================');
        console.log(`Total games: ${this.options.games}`);
        console.log(`Parallel games: ${this.options.parallel}`);
        console.log(`Max turns per game: ${this.options.maxTurns}`);
        console.log(`Starting simulation...\n`);

        // Run games in batches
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

            const child = spawn('node', [
                'ai-vs-ai-runner.js',
                '-t', this.options.maxTurns.toString(),
                '-p', // Enable player AI
                '--fast' // Run at max speed
            ], {
                stdio: 'pipe'
            });

            let output = '';
            let winner = 'Unknown';
            let turns = 0;
            let team1Score = 0;
            let team2Score = 0;

            child.stdout.on('data', (data) => {
                output += data.toString();
            });

            child.on('close', () => {
                // Parse output to get winner
                const winnerMatch = output.match(/🏆 Winner: (.+)/);
                if (winnerMatch) {
                    winner = winnerMatch[1];
                }

                const turnsMatch = output.match(/Total turns: (\d+)/);
                if (turnsMatch) {
                    turns = parseInt(turnsMatch[1]);
                }

                const team1Match = output.match(/Team 1:.+\(Score: (\d+)\)/);
                if (team1Match) {
                    team1Score = parseInt(team1Match[1]);
                }

                const team2Match = output.match(/Team 2:.+\(Score: (\d+)\)/);
                if (team2Match) {
                    team2Score = parseInt(team2Match[1]);
                }

                const duration = (Date.now() - startTime) / 1000;

                this.results.push({
                    game: gameNumber,
                    winner: winner,
                    turns: turns,
                    duration: duration,
                    team1Score: team1Score,
                    team2Score: team2Score
                });

                this.gamesRunning--;
                this.gamesCompleted++;

                // Progress update
                const progress = Math.floor((this.gamesCompleted / this.options.games) * 100);
                console.log(`[${progress}%] Game ${gameNumber}: ${winner} (${turns} turns, ${duration.toFixed(1)}s)`);

                resolve();
            });

            child.on('error', (err) => {
                console.error(`Error in game ${gameNumber}:`, err);
                this.gamesRunning--;
                resolve();
            });
        });
    }

    showResults() {
        const totalDuration = (Date.now() - this.startTime) / 1000;

        console.log('\n================================');
        console.log('📊 Final Battle Statistics');
        console.log('================================');
        console.log(`Total games: ${this.options.games}`);
        console.log(`Total time: ${totalDuration.toFixed(1)}s`);
        console.log(`Average time per game: ${(totalDuration / this.options.games).toFixed(1)}s\n`);

        // Calculate statistics
        const stats = {
            team1Wins: 0,
            team2Wins: 0,
            draws: 0,
            avgTurns: 0,
            minTurns: Infinity,
            maxTurns: 0,
            avgTeam1Score: 0,
            avgTeam2Score: 0,
            totalTeam1Score: 0,
            totalTeam2Score: 0
        };

        for (const result of this.results) {
            if (result.winner === 'Team 1 (Blue)') stats.team1Wins++;
            else if (result.winner === 'Team 2 (Red)') stats.team2Wins++;
            else stats.draws++;

            stats.avgTurns += result.turns;
            stats.minTurns = Math.min(stats.minTurns, result.turns);
            stats.maxTurns = Math.max(stats.maxTurns, result.turns);
            stats.totalTeam1Score += result.team1Score;
            stats.totalTeam2Score += result.team2Score;
        }

        stats.avgTurns /= this.results.length;
        stats.avgTeam1Score = stats.totalTeam1Score / this.results.length;
        stats.avgTeam2Score = stats.totalTeam2Score / this.results.length;

        console.log('🏆 Win Statistics:');
        console.log(`  Team 1 (Blue) wins: ${stats.team1Wins} (${(stats.team1Wins/this.options.games*100).toFixed(1)}%)`);
        console.log(`  Team 2 (Red) wins: ${stats.team2Wins} (${(stats.team2Wins/this.options.games*100).toFixed(1)}%)`);
        console.log(`  Draws: ${stats.draws} (${(stats.draws/this.options.games*100).toFixed(1)}%)`);

        // Determine balance rating
        const winRateDiff = Math.abs((stats.team1Wins - stats.team2Wins) / this.options.games * 100);
        let balanceRating = '';
        if (winRateDiff < 5) {
            balanceRating = '⚖️ EXCELLENT - Very well balanced';
        } else if (winRateDiff < 10) {
            balanceRating = '👍 GOOD - Well balanced';
        } else if (winRateDiff < 20) {
            balanceRating = '⚠️ FAIR - Some imbalance detected';
        } else {
            balanceRating = '❌ POOR - Significant imbalance';
        }

        console.log(`\n📈 Balance Rating: ${balanceRating}`);

        console.log('\n⏱️ Game Length:');
        console.log(`  Average: ${stats.avgTurns.toFixed(0)} turns`);
        console.log(`  Shortest: ${stats.minTurns} turns`);
        console.log(`  Longest: ${stats.maxTurns} turns`);

        console.log('\n💯 Average Scores:');
        console.log(`  Team 1: ${stats.avgTeam1Score.toFixed(0)}`);
        console.log(`  Team 2: ${stats.avgTeam2Score.toFixed(0)}`);
        console.log(`  Score Ratio: ${(stats.avgTeam1Score / stats.avgTeam2Score).toFixed(2)}`);

        // Save detailed results
        const resultsFile = `ai-battle-results-${Date.now()}.json`;
        fs.writeFileSync(resultsFile, JSON.stringify({
            options: this.options,
            stats: stats,
            balanceRating: balanceRating,
            results: this.results
        }, null, 2));

        console.log(`\n💾 Detailed results saved to: ${resultsFile}`);

        // Recommendations
        console.log('\n🔧 Recommendations:');
        if (winRateDiff > 10) {
            const strongerTeam = stats.team1Wins > stats.team2Wins ? 'Team 1' : 'Team 2';
            const weakerTeam = stats.team1Wins > stats.team2Wins ? 'Team 2' : 'Team 1';
            console.log(`  - ${strongerTeam} appears stronger`);
            console.log(`  - Consider buffing ${weakerTeam} or nerfing ${strongerTeam}`);
            console.log(`  - Check AI decision-making logic for biases`);
        } else {
            console.log(`  - Game appears well balanced!`);
            console.log(`  - No major adjustments needed`);
        }

        if (stats.avgTurns < 500) {
            console.log(`  - Games are ending very quickly`);
            console.log(`  - Consider increasing unit health or reducing damage`);
        } else if (stats.avgTurns > 3000) {
            console.log(`  - Games are taking very long`);
            console.log(`  - Consider increasing unit damage or adding time pressure`);
        }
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
        case '--help':
        case '-h':
            console.log('Usage: node ai-battle-simulator.js [options]');
            console.log('Options:');
            console.log('  -g, --games <n>      Number of games to simulate (default: 100)');
            console.log('  -p, --parallel <n>   Number of parallel games (default: 5)');
            console.log('  -t, --turns <n>      Max turns per game (default: 5000)');
            console.log('  -h, --help           Show this help message');
            console.log('\nExamples:');
            console.log('  node ai-battle-simulator.js -g 100        # Run 100 games');
            console.log('  node ai-battle-simulator.js -g 50 -p 10   # 50 games, 10 parallel');
            console.log('  node ai-battle-simulator.js -g 200 -t 3000 # 200 games, max 3000 turns');
            process.exit(0);
        default:
            console.warn(`Unknown option: ${args[i]}`);
    }
}

// Run the simulation
const simulator = new AIBattleSimulator(options);
simulator.run();