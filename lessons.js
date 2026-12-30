/* What the learning side of Rookery remembers. Defined here because state.js, which loads later, folds it into the save. */
const LR_FRESH = { stars: {}, cards: [], rep: {}, exam: {}, weak: {}, study: null, fixes: 0, fixDay: '', back: 0 };
/* Lessons. All words were written for Rookery, and every position is checked by tools/verify-lessons.mjs.
   Lesson: st stage 0-5, ch chapter, id, n name, th puzzle themes it trains, ph phase 0 opening 1 middlegame 2 endgame, s steps.
   Step: t text, f position, a accepted moves, m any checkmate counts, ok praise.
   r is the other side's reply; the next step then has no f and carries on from there. The reply answers a[0]. If another accepted move is played, the rest of that line is skipped.
   b: a basic step that says what to do, so other sound moves may exist.
   i: the move is an idea, not the only good move, so a miss is worded gently. g: 'win' or 'draw' is the true result of the position. */
const P1 = (t, f, a, ok, x) => ({ t, f, a: a.split(' '), ok, ...x });
const MATE = (t, f, ok) => ({ t, f, m: 1, ok });
/* A whole line: moves alternate between you and the other side */
const LINE = (f, u, L, x) => { const w = u.split(' '); return L.map(([t, ok, alt], n) => ({ t, ok, a: [w[n * 2], ...(alt ? alt.split(' ') : [])], ...(n ? {} : { f }), ...(w[n * 2 + 1] && n + 1 < L.length ? { r: w[n * 2 + 1] } : {}), ...x })); };
const LESSONS = [
  { st: 0, ch: 'First steps', id: 'lines',  n: 'Pieces that slide', s: [
    { t: 'Rooks slide along rows and columns, as far as the path is clear. Take the pawn.', f: '4k3/8/8/3p4/8/8/3R4/4K3 w - - 0 1', a: ['d2d5'], b: 1, ok: 'Straight up the column.' },
    { t: 'Bishops slide diagonally and never leave the colour they start on. Take the pawn.', f: '4k3/8/6p1/8/8/3B4/8/4K3 w - - 0 1', a: ['d3g6'], b: 1, ok: 'And it’s check, too.' },
    { t: 'The queen moves like a rook and a bishop combined. Take the pawn.', f: '4k3/8/8/1p6/8/8/8/1Q2K3 w - - 0 1', a: ['b1b5'], b: 1, ok: 'She does it all.' }] },
  { st: 0, ch: 'First steps', id: 'hops',  n: 'Knights and pawns', s: [
    { t: 'Knights jump two squares one way and one to the side, over anything. Take the pawn.', f: 'r3k3/8/8/8/3p4/8/4N3/4K3 w - - 0 1', a: ['e2d4'], b: 1, ok: 'A neat hop.' },
    { t: 'Pawns move one step, but may take two on their first move. Move two.', f: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', a: ['e2e4'], b: 1, ok: 'Off the mark.' },
    { t: 'Pawns capture diagonally. Take either pawn.', f: '4k3/8/8/3p1p2/4P3/8/8/4K3 w - - 0 1', a: ['e4d5', 'e4f5'], b: 1, ok: 'Forward to walk, sideways to bite.' },
    { t: 'Black just moved a pawn two steps and landed beside yours. For one turn you may capture it as if it moved one step. That’s en passant.', f: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', a: ['e5d6'], b: 1, ok: 'Rare, real, and very satisfying.' },
    { t: 'A pawn that reaches the far side becomes a new piece. Make a queen.', f: '8/P5k1/8/8/8/8/8/4K3 w - - 0 1', a: ['a7a8q'], b: 1, ok: 'From pawn to queen.' }] },
  { st: 0, ch: 'First steps', id: 'castle',  n: 'Castling', s: [
    { t: 'Castling tucks your king away and wakes a rook, in one move. Slide the king two squares towards the nearer rook.', f: 'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6', a: ['e1g1'], b: 1, ok: 'Safe and sound.' },
    { t: 'You can’t castle through a square that’s under attack. The black rook covers f1, so go the other way.', f: '4k3/8/8/8/8/5r2/8/R3K2R w KQ - 0 1', a: ['e1c1'], b: 1, ok: 'The long side works just as well.' }] },
  { st: 0, ch: 'First steps', id: 'check',  n: 'Check and checkmate', s: [
    { t: 'You’re in check. There are three ways out: take, block or run. That rook has no defender, so take it.', f: '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1', a: ['e1e2'], b: 1, ok: 'Problem eaten.' },
    { t: 'This time, block the check with a bishop.', f: '4r1k1/8/8/8/8/8/3P1P2/3BK2B w - - 0 1', a: ['d1e2'], b: 1, ok: 'A good umbrella.' },
    { t: 'Checkmate is a check with no way out. The black king is trapped behind its own pawns. Finish it.', f: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', a: ['d1d8'], b: 1, ok: 'Checkmate. That’s the whole game.' }] },
  { st: 0, ch: 'Winning pieces', id: 'free', th:['Loose piece'], n: 'Count before you take', s: [
    { t: 'Rough values: pawn 1, knight and bishop 3, rook 5, queen 9. The knight on c6 is guarded by a pawn. Something else is free.', f: '4k3/1p6/2n5/8/2R4b/8/8/6K1 w - - 0 1', a: ['c4h4'], b: 1, ok: 'A whole bishop for nothing.' },
    { t: 'Trades can be good too. Find a capture that wins 5 points and costs 3 at most.', f: '3qk3/8/8/3r4/8/1B6/8/3QK3 w - - 0 1', a: ['b3d5'], b: 1, ok: 'Bishop for rook is a fine deal.' }] },
  { st: 0, ch: 'Winning pieces', id: 'fork', th:['Fork'], n: 'Forks', s: [
    { t: 'A fork attacks two things at once. Hit the king and the rook with your knight.', f: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', a: ['d5c7'], b: 1, ok: 'The king must move, and the rook falls.' },
    { t: 'Pawns fork as well, and they’re the cheapest attackers of all.', f: '4k3/8/8/2r1r3/8/8/3P1K2/8 w - - 0 1', a: ['d2d4'], b: 1, ok: 'One pawn, two rooks.' }] },
  { st: 0, ch: 'Winning pieces', id: 'pin', th:['Pin','Skewer'], n: 'Pins and skewers', s: [
    { t: 'A pinned piece can’t move without exposing something bigger. Pin the knight to its king.', f: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', a: ['f1b5'], b: 1, ok: 'Frozen in place.' },
    { t: 'A pinned piece is a sitting target. Attack it with a pawn.', f: '4k3/8/2n5/1B6/3P4/8/8/4K3 w - - 0 1', a: ['d4d5'], b: 1, ok: 'It can’t run.' },
    { t: 'A skewer is the reverse: the big piece is in front. Check the king and win what’s behind it.', f: '8/8/8/3k3q/8/8/8/R3K3 w - - 0 1', a: ['a1a5'], b: 1, ok: 'The king steps off and the queen is yours.' }] },
  { st: 0, ch: 'Winning pieces', id: 'disc', th:['Discovered attack'], n: 'Discovered attacks', s: [
    { t: 'Move one piece and the one behind it attacks. Your rook is waiting behind the knight. Use the free move well.', f: '4k3/8/2q5/4N3/8/8/8/1K2R3 w - - 0 1', a: ['e5c6'], i: 1, ok: 'Check from the rook, queen for the knight.' }] },
  { st: 0, ch: 'Checkmate patterns', id: 'mates', th:['Mate in 1','Back rank','Smothered mate'], n: 'Three to remember', s: [
    { t: 'Back rank: no escape square means trouble. Mate in one.', f: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', m: 1, ok: 'Give your own king an escape square to avoid this.' },
    { t: 'Queen and helper: the knight protects the queen, so the king can’t take her. Mate in one.', f: '5rk1/5pp1/8/6N1/8/3Q4/8/6K1 w - - 0 1', m: 1, ok: 'A queen with a bodyguard.' },
    { t: 'Smothered: the king is boxed in by its own side, and only a knight can reach it. Mate in one.', f: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', m: 1, ok: 'The prettiest one of all.' }] },
  { st: 0, ch: 'Checkmate patterns', id: 'finish', ph:2,th:['Mate in 1'], n: 'Finishing the job', s: [
    { t: 'Two rooks mow the board row by row. One holds the 7th row. Deliver mate with the other.', f: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', m: 1, ok: 'The lawnmower.' },
    { t: 'With a queen, bring your king to help. It’s in place now. Mate in one.', f: '7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', m: 1, ok: 'Teamwork.' },
    { t: 'Careful: if Black isn’t in check but has no moves, it’s a draw by stalemate. Mate in one, without stalemating.', f: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', m: 1, ok: 'Always check that they have a move, or are in check.' }] },
  { st: 0, ch: 'Opening sense', id: 'centre', ph:0, n: 'The first ten moves', s: [
    { t: 'Take space in the middle. Push a centre pawn two squares.', f: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', a: ['e2e4', 'd2d4'], i: 1, ok: 'That opens a bishop and the queen too.' },
    { t: 'Bring out a knight, and choose the one that attacks something.', f: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', a: ['g1f3'], i: 1, ok: 'A move with a threat gains time.' },
    { t: 'Your pieces are out on the short side. Get the king safe.', f: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', a: ['e1g1'], i: 1, ok: 'Centre, pieces, king. That’s a good opening.' }] },
  { st: 0, ch: 'Opening sense', id: 'quick', ph:0,th:['Defence'], n: 'Stop the four-move mate', s: [
    { t: 'You’re Black. The queen and bishop both aim at f7, and Qxf7 would be mate. Stop it.', f: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', a: ['g7g6', 'd8e7'], i: 1, ok: 'Good. g6 is best, as it also chases the queen.' },
    { t: 'She aims at f7 again. Block her with a developing move.', f: 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4', a: ['g8f6'], i: 1, ok: 'The attack is over, and you’re ahead in development.' }] },
  { st: 1, ch: 'Plans', id: 'plans', ph:1, n: 'Better squares', s: [
    { t: 'Rooks belong on open columns. Move yours to one.', f: '6k1/pp3ppp/2p5/8/8/2P5/PP3PPP/R5K1 w - - 0 1', a: ['a1e1', 'a1d1'], i: 1, ok: 'And it threatens mate on the back rank.' },
    { t: 'Knights love central squares that no pawn can attack. Find one.', f: '4k3/pp3ppp/3p4/8/4P3/2N5/PP3PPP/6K1 w - - 0 1', a: ['c3d5'], i: 1, ok: 'It’s called an outpost.' }] },
  { st: 1, ch: 'Endgames', id: 'pawns', ph:2,th:['Endgame','Promotion'], n: 'Pawns and kings', s: [
    { t: 'The black king is too far away to catch your pawn. Run!', f: '8/8/8/P7/8/8/8/4K2k w - - 0 1', a: ['a5a6'], b: 1, ok: 'Count the squares and trust the count.' },
    { t: 'In an endgame the king is a strong piece. Step aside so your pawn can advance with its support.', f: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', a: ['d6c6', 'd6e6'], b: 1, ok: 'King first, pawn second.' }] },
  { st: 0, ch: 'First steps', id: 'safe', n: 'Is it safe?', th: ['Loose piece'], s: [
    P1('A pawn is attacking your knight. Move it to a square where nothing can take it.', '4k3/ppp2ppp/8/3p4/4N3/8/PPP2PPP/4K3 w - - 0 1', 'e4c3 e4g3 e4d2 e4c5 e4g5', 'Before every move, ask what they can take.'),
    P1('Two rooks face each other. Is the black one guarded?', '4r1k1/5ppp/8/8/8/2N5/5PPP/4R1K1 w - - 0 1', 'e1e8', 'Nobody was guarding it, and it’s checkmate too.')] },
  { st: 0, ch: 'Checkmate patterns', id: 'ladder', n: 'The ladder', ph: 2, s: LINE('8/8/4k3/8/R7/1R6/8/6K1 w - - 0 1', 'b3b5 e6d6 a4a6 d6c7 b5h5 c7b7 a6g6 b7c7 h5h7 c7d8 g6g8', [
    ['Two rooks climb the board like a ladder. The a4 rook guards the 4th row. Use the other to guard the 5th.', 'The king can’t step down any more.'],
    ['Now jump the back rook over the front one and give check on the 6th row.', 'One rook holds, the other checks.'],
    ['The king has walked up to your rooks. Slide the b5 rook far away along its row.', 'Distance keeps rooks safe.'],
    ['He attacks the other rook. Send it far away along the 6th row as well.', 'Now both are out of reach.', 'a6d6 a6e6 a6f6'],
    ['Climb again. Check on the 7th row.', 'Nearly there.'],
    ['One last rung. Give checkmate.', 'That’s the ladder. It works from any starting point.']], { i: 1 }) },
  { st: 0, ch: 'Checkmate patterns', id: 'kissing', n: 'Queen with a bodyguard', th: ['Mate in 1', 'Mate in 2'], s: [
    MATE('Put the queen right beside the king, protected by your bishop.', '5rk1/5ppp/8/8/8/3Q4/2B2PPP/6K1 w - - 0 1', 'He can’t take a guarded queen.'),
    MATE('This time the bodyguard is a pawn.', '6k1/5p1p/5PpQ/8/8/8/5PPP/6K1 w - - 0 1', 'A small guard is still a guard.'),
    MATE('And here it is the king himself.', '3k4/8/3K4/8/8/8/8/7Q w - - 0 1', 'Queen and king make a team.')] },
  { st: 0, ch: 'Checkmate patterns', id: 'stale', n: 'Don’t let them off', ph: 2, s: [
    MATE('Black has only a king, and it is nearly out of moves. Give checkmate, not stalemate.', '7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'Check plus no escape. That’s the full recipe.'),
    P1('Making a queen here would leave Black with no legal move and no check: a draw. Promote to something else and still win.', '8/5P1k/5K2/8/8/8/8/8 w - - 0 1', 'f7f8r', 'A rook is plenty.', { i: 1, g: 'win' })] },
  { st: 0, ch: 'Opening sense', id: 'greedy', n: 'Queens who leave home early', ph: 0, s: [
    P1('Black’s queen came out on move two. Bring a piece out and chase her at the same time.', 'rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', 'b1c3', 'You gained a move for free.', { i: 1 }),
    P1('Early on, the pawn beside the king is soft. Black’s last move left e5 with nobody guarding it. Take it.', 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', 'f3e5', 'Free pawns are worth having when nothing bites back at once.', { i: 1 })] },

  { st: 1, ch: 'Tactics', id: 'dbl', n: 'Queen forks', th: ['Fork', 'Loose piece'], s: [
    P1('Loose pieces are targets. Find a check that also hits the bishop.', '4k3/pp3ppp/8/8/7b/8/PP3PPP/3QK3 w - - 0 1', 'd1a4', 'He must deal with the check, and the bishop is yours.', { i: 1 }),
    P1('Same idea along a diagonal. Check the king and hit the knight.', '6k1/5pp1/7p/n7/8/8/5PPP/3Q2K1 w - - 0 1', 'd1d8', 'Queens fork best when something is unguarded.', { i: 1 })] },
  { st: 1, ch: 'Tactics', id: 'nfork', n: 'Knight forks with a set-up', th: ['Fork', 'Sacrifice'], s: [
    P1('Look for squares from which your knight would hit two big pieces.', '2r3k1/5pp1/7p/3N4/8/8/5PPP/6K1 w - - 0 1', 'd5e7', 'King and rook. The rook falls.'),
    ...LINE('5k2/4qpp1/7p/2N1n3/8/8/4QPPP/6K1 w - - 0 1', 'e2e5 e7e5 c5d7 f8e7 d7e5', [
      ['No fork yet, but you can pull the queen onto a forking square. Take the knight with your queen.', 'It looks mad. Watch.'],
      ['The queen took back. Now fork.', 'King and queen at once.'],
      ['Collect.', 'You gave a queen and got a queen and a knight.']])] },
  { st: 1, ch: 'Tactics', id: 'guard', i: 1, n: 'Remove the guard', th: ['Deflection', 'Loose piece'], s: [
    ...LINE('4k3/pp3ppp/2n5/1B2b3/8/5N2/PP3PPP/4K3 w - - 0 1', 'b5c6 b7c6 f3e5', [
      ['The bishop on e5 has one guard. Get rid of it.', 'The guard is gone, with check.'],
      ['Now take what it was guarding.', 'Ask what each piece is protecting, then remove it.']]),
    P1('Your queen and bishop aim at h7, but a knight guards it. Deal with that knight.', '2r2rk1/5pp1/1q3n2/6B1/7Q/3B4/5PPP/2RR2K1 w - - 0 1', 'g5f6', 'Now checkmate on h7 can’t be stopped cheaply.')] },
  { st: 1, ch: 'Tactics', id: 'deflect', i: 1, n: 'Drag the defender away', th: ['Deflection', 'Back rank'], s: [
    ...LINE('3r2k1/3q1ppp/8/8/Q7/8/5PPP/4R1K1 w - - 0 1', 'a4d7 d8d7 e1e8', [
      ['Black’s rook has two jobs: guard the queen and guard the back row. Make it choose.', 'It took back, and left its post.'],
      ['The back row is empty.', 'One defender, two jobs: that’s your chance.']]),
    ...LINE('3r2k1/3P1pp1/7p/8/8/8/6PP/4R1K1 w - - 0 1', 'e1e8 d8e8 d7e8q', [
      ['Your pawn is one step from glory, but the rook stands in the way. Pull it aside.', 'Take it or lose the rook. Either is grim.'],
      ['Now promote.', 'A rook spent, a queen earned.']])] },
  { st: 1, ch: 'Tactics', id: 'trap', i: 1, n: 'Trapped pieces', th: ['Trapped piece'], s: [
    ...LINE('6k1/5ppp/8/8/8/8/bP3PPP/2K5 w - - 0 1', 'b2b3 h7h6 c1b2', [
      ['The bishop grabbed a pawn in the corner. Shut the door behind it.', 'No way out.'],
      ['Now go and get it.', 'Always check the exit before you grab.']], { i: 1 }),
    ...LINE('r1bqkbnr/2p2ppp/p2p4/1p6/3QP3/1B6/PPP2PPP/RNB1K2R b KQkq - 0 8', 'c7c5 d4d5 c8e6 d5c6 e6d7 c6d5 c5c4', [
      ['You’re Black, and White’s bishop on b3 is short of squares. Start by hitting the queen.', 'She threatens mate on f7 and the rook now. Stay calm.'],
      ['Guard f7 and hit her again.', 'She gives check instead.'],
      ['Block with the bishop.', 'She has to leave again.'],
      ['Close the cage.', 'A very old trap, and it still catches people.']])] },
  { st: 1, ch: 'Tactics', id: 'cct', i: 1, n: 'Checks, captures, threats', th: ['Mate in 2', 'Back rank', 'Winning tactic'], s: [
    ...LINE('4r1k1/1p3ppp/8/8/8/2Q5/5PPP/2R3K1 w - - 0 1', 'c3c8 e8c8 c1c8', [
      ['Look at every check first, even silly ones. Mate in two.', 'Forced.'],
      ['Finish.', 'Checks, then captures, then threats. Every single move.']]),
    ...LINE('1r4k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1', 'd2d8 b8d8 d1d8', [
      ['Two attackers against one defender on the back row.', 'He must take.'],
      ['And again.', 'Count attackers and defenders on the key square.']])] },
  { st: 1, ch: 'Tactics', id: 'luft', i: 1, n: 'Your own back row', th: ['Back rank', 'Defence'], s: [
    P1('Don’t take the queen yet! Black is waiting to mate you on c1. Find a safe way.', '2r3k1/1q3ppp/8/8/8/1Q6/5PPP/2R3K1 w - - 0 1', 'c1c8', 'You swapped the dangerous rook first.', {}),
    P1('Your king has no escape square, and rooks are still about. Make one with a pawn.', 'r2r2k1/pp3pp1/7p/8/8/P7/1P3PPP/R2R2K1 w - - 0 1', 'h2h3 g2g3 h2h4 g2g4 f2f3', 'One quiet pawn move can save a game.', { i: 1 })] },
  { st: 1, ch: 'Checkmate patterns', id: 'battery', n: 'Batteries', th: ['Sacrifice', 'Mate in 2'], s: [
    ...LINE('2r1r1k1/5ppp/8/8/8/4Q3/4RPPP/4R1K1 w - - 0 1', 'e3e8 c8e8 e2e8', [
      ['Three of your pieces stand on one column. Count, then crash through.', 'One down.'],
      ['Carry on.', 'Pieces lined up on one line hit much harder.']]),
    MATE('Queen and bishop on the same diagonal. Mate in one.', '5rk1/5p1p/8/8/8/2Q5/1B3PPP/6K1 w - - 0 1', 'The bishop holds the queen’s hand.')] },
  { st: 1, ch: 'Opening sense', id: 'f7', n: 'The weakest square', ph: 0, th: ['Fork', 'Defence'], s: [
    P1('You’re Black. White’s knight and bishop both hit f7. Close the bishop’s line.', 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', 'd7d5', 'The best reply, and it opens your own pieces too.'),
    P1('White took on d5. Taking back with the knight invites trouble on f7. Hit the bishop instead.', 'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', 'c6a5', 'A pawn for quick play. That’s the main line.', { i: 1 })] },
  { st: 1, ch: 'Plans', id: 'ahead', n: 'When you’re ahead, trade', ph: 2, s: [
    P1('You’re a rook up. Swap queens and the win gets simple.', '2q3k1/5pp1/7p/8/8/2Q4P/2R2PP1/6K1 w - - 0 1', 'c3c8', 'Fewer pieces, fewer accidents.', { i: 1 }),
    P1('You’re a pawn up and the rooks face each other. Is this trade safe and useful?', '3r2k1/pp3ppp/8/8/8/8/PPP2PPP/3R2K1 w - - 0 1', 'd1d8', 'An extra pawn shines once the rooks are gone.', { i: 1 })] },
  { st: 1, ch: 'Plans', id: 'seventh', i: 1, n: 'Rooks on the 7th', ph: 1, s: [
    P1('Rooks love the row where the enemy pawns began. Go there.', 'r5k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', 'd1d7', 'It attacks sideways and keeps the king in.'),
    P1('Two rooks on the 7th are a monster. Bring the second one in.', '1r3rk1/pp1R1ppp/8/8/8/6P1/PP3PKP/4R3 w - - 0 1', 'e1e7', 'Pawns will fall like leaves.')] },
  { st: 1, ch: 'Endgames', id: 'opp', i: 1, n: 'The opposition', ph: 2, th: ['Endgame'], s: [
    ...LINE('8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', 'e2e3 e6d6 e4f5 d6e7 f5e5 e7d7 e5f6', [
      ['Kings face to face, one square between: whoever must move gives way. Use your spare pawn move.', 'Now Black has to step aside.'],
      ['He went left, so go forward on the right.', 'Past him.'],
      ['Face him again.', 'He has to give way once more.'],
      ['And round the other side.', 'Your king leads and the pawn follows home.']], { g: 'win' }),
    P1('Now you’re the defender. Step back so that you can face his king when it comes forward.', '8/4k3/4P3/4K3/8/8/8/8 b - - 0 1', 'e7e8', 'Straight back. Whichever way he comes, you can face him. A draw.', { g: 'draw' })] },
  { st: 1, ch: 'Endgames', id: 'rpawn', n: 'The rook’s pawn draw', ph: 2, th: ['Endgame', 'Defence'], s: [
    P1('A pawn on the edge can’t win if your king reaches the corner in front of it. Head there.', '8/4k3/8/P7/1K6/8/8/8 b - - 0 1', 'e7d7 e7d8 e7d6', 'You’ll sit in the corner, and it ends in stalemate.', { g: 'draw' }),
    P1('Even a bishop doesn’t help White here: the corner h8 is dark and the bishop runs on light squares. Get to the corner.', '5k2/8/8/7P/6K1/3B4/8/8 b - - 0 1', 'f8g7 f8g8 f8f7', 'It’s called the wrong bishop. Remember it when you’re losing.', { g: 'draw' })] },
  { st: 1, ch: 'Endgames', id: 'behind', n: 'Rooks behind passed pawns', ph: 2, th: ['Endgame'], s: LINE('1r4k1/5ppp/8/P7/8/8/5PPP/3R2K1 w - - 0 1', 'd1a1 b8a8 a5a6 g8f8 a6a7', [
    ['Your a-pawn is free to run. Put the rook behind it.', 'With each step forward the rook gains room.'],
    ['Black had to stand in front of it. Push.', 'His rook has even less space now.'],
    ['One more step.', 'His rook is stuck for good, and your king is free to walk.']], { i: 1 }) },

  { st: 2, ch: 'Tactics', id: 'smother', i: 1, n: 'Philidor’s legacy', th: ['Smothered mate', 'Sacrifice'], s: LINE('5r1k/6pp/8/6N1/8/1Q6/6PP/6K1 w - - 0 1', 'g5f7 h8g8 f7h6 g8h8 b3g8 f8g8 h6f7', [
    ['The king is cramped. Start with a knight check.', 'Taking the knight loses on the back row, so he runs.'],
    ['Two pieces can check at once. Move the knight so that the queen checks as well.', 'Double check: the king has to move.'],
    ['Now the famous move. Give up the queen on g8.', 'The rook must take, and blocks its own king in.'],
    ['Finish with the knight.', 'Smothered. This idea is over 500 years old.']]) },
  { st: 2, ch: 'Tactics', id: 'decoy', n: 'Decoys', th: ['Deflection', 'Fork', 'Sacrifice'], s: LINE('6k1/1q3ppp/8/3N4/8/8/5PPP/2R3K1 w - - 0 1', 'c1c8 b7c8 d5e7 g8f8 e7c8', [
    ['A fork on e7 would be lovely if the queen stood on c8. Invite her.', 'She has no choice.'],
    ['Fork.', 'There she is.'],
    ['Collect.', 'A decoy pulls a piece onto a bad square.']]) },
  { st: 2, ch: 'Tactics', id: 'over', i: 1, n: 'Overworked pieces', th: ['Deflection', 'Winning tactic'], s: LINE('4r1k1/3q1ppp/8/1n6/8/1Q6/5PPP/1R2R1K1 w - - 0 1', 'e1e8 d7e8 b3b5', [
    ['The queen guards the rook on e8 and the knight on b5. Use one of them to pull her away.', 'She took back.'],
    ['The other one is free.', 'When a piece has two jobs, attack one and win the other.']]) },
  { st: 2, ch: 'Tactics', id: 'between', n: 'The in-between move', th: ['Winning tactic', 'Discovered attack'], s: [
    ...LINE('5rk1/5ppp/8/8/3q4/3B4/5PPP/3QR1K1 w - - 0 1', 'd3h7 g8h7 d1d4', [
      ['Your bishop stands between the queens. Move it with a check.', 'He has to answer the check first.'],
      ['Now take the queen.', 'A check in between changes everything.']]),
    P1('A bishop attacks your rook, and you could take it. But first?', '3r2k1/5pp1/7p/8/8/2b5/1P1R1PPP/3R2K1 w - - 0 1', 'd2d8', 'Take the rook with check. The bishop is still hanging.', { i: 1 })] },
  { st: 2, ch: 'Tactics', id: 'clear', i: 1, n: 'Clear the way', th: ['Sacrifice', 'Mate in 3'], s: LINE('5rk1/5pp1/4p1P1/8/8/8/5PK1/3Q3R w - - 0 1', 'h1h8 g8h8 d1h1 h8g8 h1h7', [
    ['Your queen wants to be where your rook is. Get rid of the rook, with check.', 'The column is clear.'],
    ['Bring the queen in with check.', 'He can only go back.'],
    ['Finish.', 'The pawn on g6 held the queen’s hand.']]) },
  { st: 2, ch: 'Checkmate patterns', id: 'greek', i: 1, n: 'The Greek gift', th: ['Sacrifice'], s: LINE('rnbq1rk1/ppp2ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', 'd3h7 g8h7 f3g5 h7g8 d1h5', [
    ['No knight guards h7, your pawn on e5 keeps f6 clear, and your pieces are ready. Crash in.', 'He took it.'],
    ['Next the knight, with check.', 'He goes home.'],
    ['Bring the queen.', 'Mate on h7 is the threat. Before you try this, count: bishop, knight, queen, and no defender of h7.']]) },
  { st: 2, ch: 'Checkmate patterns', id: 'patterns', n: 'Arabian, Boden, Anastasia', th: ['Mate in 1', 'Mate in 2', 'Sacrifice'], s: [
    MATE('Rook and knight, corner king. Mate in one.', '7k/1R6/5N2/8/8/8/5PPP/6K1 w - - 0 1', 'The Arabian mate. The knight guards the rook and g8.'),
    ...LINE('2kr4/pp1n1ppp/2p5/8/5B2/2QB4/5PPP/6K1 w - - 0 1', 'c3c6 b7c6 d3a6', [
      ['Two bishops can cross their beams on a castled king. Open the last door.', 'The pawn had to take.'],
      ['Mate.', 'Boden’s mate, two bishops in a cross.']]),
    ...LINE('5r1k/1p2Nppp/p7/7Q/4R3/8/5PPP/6K1 w - - 0 1', 'h5h7 h8h7 e4h4', [
      ['The knight takes g8 and g6 away. Open the edge column.', 'He took the queen.'],
      ['Mate.', 'Anastasia’s mate, named after a novel.']])] },
  { st: 2, ch: 'Checkmate patterns', id: 'opera', n: 'Development beats material', ph: 0, th: ['Sacrifice', 'Mate in 2'], s: LINE('4kb1r/3n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1', 'b3b8 d7b8 d1d8', [
    ['Paul Morphy had this in Paris in 1858. All his pieces are out, Black’s are asleep. Mate in two.', 'The knight must take.'],
    ['Mate.', 'He gave up a queen because he had more pieces in the fight.']]) },
  { st: 2, ch: 'Calculation', id: 'calc1', n: 'See two moves ahead', th: ['Winning tactic', 'Skewer'], s: [
    ...LINE('8/pp4k1/2p5/4P1Np/2B2K2/2P5/P5rP/8 b - - 3 32', 'g2g4 f4f5 g4c4', [
      ['You’re Black. Which check hits something behind the king?', 'He steps away.'],
      ['Take it.', 'Checks that attack two things come first.']]),
    ...LINE('2r3k1/5p1p/3p2pP/p2Pp3/1q2P1P1/2b2Q2/5P2/2R3K1 w - - 1 37', 'f3f6 g8f8 f6h8 f8e7 h8c8', [
      ['One queen move threatens mate and something else.', 'He runs from the mate.'],
      ['Chase him with a check.', 'And what is in the corner?'],
      ['Take it.', 'You saw it all before moving. That’s calculation.']])] },
  { st: 2, ch: 'Plans', id: 'outpost', n: 'Outposts and weak squares', ph: 1, s: [
    P1('No black pawn can ever attack d5. Put a knight there.', '2r2rk1/pp3ppp/3p4/4p3/4P3/2N5/PP3PPP/2R2RK1 w - - 0 1', 'c3d5', 'A knight there is worth nearly a rook.', { i: 1 }),
    P1('Weak squares are made by pawn moves. Which one of your pieces should head for d4, in front of Black’s lone pawn?', 'r2q1rk1/pp2bppp/2n1bn2/3p4/8/2N1BN2/PP2BPPP/R2Q1RK1 w - - 0 12', 'f3d4', 'Blocked, the lone pawn becomes a target.', { i: 1 })] },
  { st: 2, ch: 'Plans', id: 'iqp', i: 1, n: 'The lone pawn', ph: 1, th: ['Pin'], s: [
    P1('The d5 pawn has no neighbours to guard it, and it is pinned to the rooks. Attack it with a pawn.', '3r2k1/pp1r1ppp/8/3p4/3R4/8/PP2PPPP/3R2K1 w - - 0 1', 'e2e4', 'Piled up, pinned and lost.', { i: 1 }),
    P1('Your turn to own the lone pawn. It is strongest when it moves. Break open the centre.', 'r1bq1rk1/pp2bppp/2n2n2/8/3P4/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 12', 'd4d5', 'Your pieces spring to life behind the pawn.', { i: 1 })] },
  { st: 2, ch: 'Plans', id: 'bishops', n: 'Good and bad bishops', ph: 1, s: [
    P1('Black’s bishop is stuck behind its own pawns. Keep it bad: give up your bishop for the good knight.', '6k1/pp1b1ppp/4pn2/3p2B1/3P4/3BP3/PP3PPP/6K1 w - - 0 1', 'g5f6', 'You kept the bishop that has targets.', { i: 1 }),
    P1('Your knight will rule over that bishop from the square in front of the centre. Start the trip to d4.', '4k3/pp1b1ppp/4p3/3pP3/5P2/2N5/PP4PP/4K3 w - - 0 1', 'c3e2', 'Next stop d4, where nothing can touch it.', { i: 1 })] },
  { st: 2, ch: 'Opening sense', id: 'breaks', n: 'Pawn breaks', ph: 0, s: [
    P1('French Defence, and you’re Black. Hit the bottom of White’s chain.', 'rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', 'c7c5', 'Attack a chain at its base.', { i: 1 }),
    P1('White’s centre points to the queen’s side, so play there. Prepare c5.', 'r1bq1rk1/ppp1npbp/3p1np1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 0 9', 'b2b4 f3e1 f3d2', 'Pawns point the way to your side of the board.', { i: 1 }),
    P1('Four pawns against three? No: two against three. March your b-pawn at them to leave a weak one behind.', 'r3r1k1/pp3ppp/2p1bn2/3p4/1P6/2N1P3/P3BPPP/1R3RK1 w - - 0 1', 'b4b5', 'The minority attack. Fewer pawns, but the weakness is theirs.', { i: 1 })] },
  { st: 2, ch: 'Endgames', id: 'keysq', i: 1, n: 'Key squares', ph: 2, th: ['Endgame', 'Promotion'], s: [
    P1('Get your king two rows ahead of the pawn and it always wins. Go forward, not the pawn.', '8/8/3k4/8/8/3K4/3P4/8 w - - 0 1', 'd3d4 d3e4 d3c4', 'King first, and the pawn keeps a spare move for later.', { g: 'win', i: 1 }),
    P1('Your king is on a winning square. Step to the side, so the pawn can come up behind it.', '3k4/8/3K4/8/3P4/8/8/8 w - - 0 1', 'd6c6 d6e6', 'Two rows ahead of the pawn: it wins whoever is to move.', { g: 'win', i: 1 })] },
  { st: 2, ch: 'Endgames', id: 'lucena', n: 'Lucena: building a bridge', ph: 2, th: ['Endgame', 'Promotion'], s: LINE('3K4/3P2k1/8/8/8/8/2r5/5R2 w - - 0 1', 'f1f4 c2c1 d8e7 c1e1 e7d6 e1d1 d6e6 d1e1 e6d5 e1d1 f4d4', [
    ['The most useful rook ending there is. Your king hides in front of the pawn. Lift the rook to the 4th row.', 'You’ll see why in a moment.'],
    ['Come out.', 'He starts checking.'],
    ['Walk towards the checks.', 'More checks.'],
    ['Stay beside the pawn.', 'And another.'],
    ['One row further down.', 'His last check.'],
    ['Now block with the rook.', 'The bridge. The pawn queens.']], { g: 'win', i: 1 }) },
  { st: 2, ch: 'Endgames', id: 'philidor', i: 1, n: 'Philidor: the draw to know', ph: 2, th: ['Endgame', 'Defence'], s: LINE('4k3/R7/8/3KP3/8/8/8/7r b - - 0 1', 'h1h6 a7b7 h6g6 e5e6 g6g1 d5d6 g1d1', [
    ['You’re a pawn down. Put the rook on the row in front of his king so it can’t come forward.', 'Now it can’t pass.'],
    ['Just wait on that row.', 'Patience holds the draw.', 'h6a6'],
    ['He pushed the pawn, so his king has nowhere to hide. Go far behind it.', 'Far away is best.', 'g6g2 g6g3'],
    ['Check him from behind.', 'He can’t escape the checks. Draw.']], { g: 'draw', i: 1 }) },
  { st: 2, ch: 'Endgames', id: 'outside', n: 'The far-off passed pawn', ph: 2, th: ['Endgame'], s: LINE('8/5kp1/7p/8/PK3P1P/8/8/8 w - - 0 1', 'a4a5 f7e6 a5a6 e6d7 a6a7', [
    ['A passed pawn far from the kings is a magnet. Push it.', 'His king must chase it.'],
    ['Keep going.', 'Still chasing.'],
    ['One more.', 'He can stop it, but your king now walks across and eats his pawns.']], { g: 'win', i: 1 }) },

  { st: 3, ch: 'Tactics', id: 'mill', n: 'The windmill', th: ['Discovered attack', 'Winning tactic'], s: LINE('7k/pb3pR1/5B1p/8/8/8/1P3PPP/6K1 w - - 0 1', 'g7f7 h8g8 f7g7 g8h8 g7b7 h8g8 b7g7 g8h8 g7a7', [
    ['Rook and bishop take turns to give check. Grab a pawn, and the bishop checks.', 'Step one.'],
    ['Go back with check.', 'He has to return to the corner.'],
    ['Now take something bigger.', 'Discovered check again.'],
    ['Back once more.', 'Round it goes.'],
    ['And the last one.', 'The windmill eats everything on its row.']], { i: 1 }) },
  { st: 3, ch: 'Tactics', id: 'perp', n: 'Saving lost games', th: ['Defence'], s: [
    ...LINE('6k1/5p1p/8/8/7Q/8/qr4PP/7K w - - 0 1', 'h4d8 g8g7 d8g5 g7f8 g5d8', [
      ['You’re a rook down and about to be mated. His king has no pawns around it. Start checking.', 'Good.', 'h4g5'],
      ['Again.', 'He can’t get away.'],
      ['And again.', 'The same position three times is a draw.']], { g: 'draw' }),
...LINE('k4r2/2Q1K3/8/8/8/8/8/8 b - - 0 1', 'f8f7 e7d6 f7c7', [
      ['You’re Black. Your king can’t move, so losing the rook would be stalemate. Use that!', 'If he takes the rook, it’s stalemate. So he steps away.'],
      ['And your rook was lined up with the queen.', 'Players call this the mad rook. Remember it when all seems lost.']], { g: 'draw', i: 1 }),
    P1('One more. Where can the rook give itself up?', 'k7/2Q5/8/8/8/1K6/r7/8 b - - 0 1', 'a2b2', 'Take it and it’s stalemate.', { g: 'draw', i: 1 })] },
  { st: 3, ch: 'Calculation', id: 'calc2', n: 'Forcing lines', th: ['Mate in 3', 'Sacrifice', 'Deflection'], s: [
    ...LINE('8/p1pQ3p/6pk/5r2/1P1b3q/1B4P1/PP5P/4R2K b - - 0 35', 'f5f1 e1f1 h4e4 f1f3 e4f3', [
      ['You’re Black, and your queen is attacked. Ignore that. Check!', 'He took it.'],
      ['Another check, on the long diagonal.', 'He blocks.'],
      ['Mate.', 'Every move was a check, so there was only one line to work out.']]),
    ...LINE('6k1/pp3rp1/8/3Q4/2PP3p/bP5P/P1q2P2/4R2K w - - 0 30', 'e1e8 a3f8 e8f8 g8f8 d5d8', [
      ['The rook on f7 is pinned. That makes the king very lonely.', 'He blocks.'],
      ['Take it anyway.', 'The rook on f7 was pinned, so the king had to take.'],
      ['Mate.', 'Pins, checks, mate.']])] },
  { st: 3, ch: 'Calculation', id: 'desp', n: 'Trades that aren’t trades', th: ['Sacrifice', 'Fork'], s: LINE('r3k2r/1pp2pp1/p3pq1p/3pN3/3n1P2/2N5/PPPQ1P2/R3R1K1 b kq - 1 16', 'f6e5 e1e5 d4f3 g1g2 f3d2', [
    ['You’re Black. The knight on e5 is guarded, or is it? Look two moves on.', 'The rook took your queen.'],
    ['Now the point.', 'King, queen and rook, all at once.'],
    ['Take the queen.', 'You’re a piece up, and the rook on e5 has to watch out.']]) },
  { st: 3, ch: 'Attack', id: 'storm', n: 'Kings on opposite sides', ph: 1, s: [
    P1('Black castled short. Put your king on the other side, so that your pawns are free to attack.', 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 3 9', 'e1c1 f1c4', 'Now it’s a race, and speed counts more than pawns.', { i: 1 }),
    P1('Start the race. Which pawn opens a door to his king?', '2rq1rk1/pp1bppbp/2np1np1/8/3NP3/1BN1BP2/PPPQ2PP/2KR3R w - - 8 11', 'h2h4 g2g4 c1b1', 'h4, h5, and the rook on h1 wakes up.', { i: 1 })] },
  { st: 3, ch: 'Attack', id: 'dark', n: 'Holes around the king', ph: 1, th: ['Mate in 2'], s: [
    P1('Black pushed g6 and lost the bishop that guarded the dark squares. Move in.', '5rk1/5p1p/6p1/6B1/8/4Q3/5PPP/6K1 w - - 0 1', 'g5h6', 'The queen follows to the same squares.', { i: 1 }),
    MATE('Finish it.', '5rk1/5p1p/5BpQ/8/8/8/5PPP/6K1 w - - 0 1', 'Two pieces on one colour and nobody to argue.')] },
  { st: 3, ch: 'Plans', id: 'xsac', n: 'Rook for knight', ph: 1, th: ['Sacrifice', 'Deflection'], s: [
    P1('Your queen and bishop aim at h7, and only a knight holds it. A rook is worth more than a knight, but not here.', '3q1rk1/p2b1ppp/1p2pn2/8/3P4/2PQ4/P1B3PP/4RR1K w - - 0 1', 'f1f6', 'Take it back and it’s mate on h7. Count what a piece is doing, not just its price.'),
    ...LINE('6k1/pp3ppp/1b1P4/8/8/1R6/5PPP/6K1 w - - 0 1', 'b3b6 a7b6 d6d7', [
      ['One bishop stands between your pawn and a new queen. What is it worth to you?', 'A whole rook, gladly.'],
      ['Run.', 'Nobody can stop it.']], { i: 1 })] },
  { st: 3, ch: 'Plans', id: 'proph', n: 'What do they want?', ph: 1, th: ['Defence'], s: [
    P1('Black would love to pin your knight with a bishop on g4. Say no in advance.', 'r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1BP2N2/PP1P1PPP/RNBQR1K1 w - - 0 9', 'h2h3', 'Now d4 comes in peace. Asking what they want is half of strategy.', { i: 1 }),
    P1('You’re Black. White wants to play b4 and shut your bishop out. Stop it while you can.', 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/P1NP1N2/1PP2PPP/R1BQ1RK1 b - - 0 7', 'a7a6 a7a5', 'Now the bishop has a home on a7, or b4 is ruled out.', { i: 1 })] },
  { st: 3, ch: 'Plans', id: 'active', n: 'Active rooks', ph: 2, th: ['Endgame', 'Defence'], s: [
    P1('Your rook could sit back and guard your pawns. Or it could go hunting. Go hunting!', '2r3k1/pp3ppp/8/8/8/6P1/PP3PKP/3R4 w - - 0 1', 'd1d7', 'An active rook is worth a pawn.', { i: 1 })] },
  { st: 3, ch: 'Endgames', id: 'break', i: 1, n: 'Pawn breakthrough', ph: 2, th: ['Endgame', 'Promotion', 'Sacrifice'], s: LINE('8/ppp5/8/PPP5/8/8/8/K6k w - - 0 1', 'b5b6 a7b6 c5c6 b7c6 a5a6 b6b5 a6a7', [
    ['Three against three, and the kings are far away. Your pawns are closer. Give one up.', 'If he takes with the c-pawn, push the a-pawn instead.'],
    ['Give another.', 'Now nobody guards the a-column.'],
    ['Run.', 'He is too slow.'],
    ['One more.', 'A queen for two pawns.']], { g: 'win' }) },
  { st: 3, ch: 'Endgames', id: 'qvp', i: 1, n: 'Queen against a pawn on the 7th', ph: 2, th: ['Endgame', 'Promotion'], s: [
    ...LINE('8/8/8/1K6/4Q3/8/3p1k2/8 w - - 0 1', 'e4d3 f2e1 d3e3 e1d1 b5c4', [
      ['Your king is far off. Win time by driving his king in front of his own pawn. First hit the pawn.', 'He guards it.'],
      ['Check, so that he must block his pawn.', 'It can’t queen now.'],
      ['Use the free move to bring your king.', 'Repeat until your king arrives. It works for centre and knight’s pawns.']], { g: 'win', i: 1 }),
    P1('But bishop’s pawns are special. You’re Black and in check. Find the drawing trick.', '8/8/8/3K4/8/1Q6/2p5/1k6 b - - 0 1', 'b1a1', 'If the queen takes the pawn, it’s stalemate.', { g: 'draw' })] },
  { st: 3, ch: 'Endgames', id: 'tri', n: 'Losing a move on purpose', ph: 2, th: ['Endgame'], s: LINE('2k5/8/p1P5/P2K4/8/8/8/8 w - - 0 1', 'd5d4 c8d8 d4c4 d8c8 c4d5 c8c7 d5c5', [
    ['If it were Black’s turn here, White would win. So hand him the turn: walk in a triangle.', 'Your king has three squares to use, his has two.', 'd5c4'],
    ['Second side.', 'He shuffles.'],
    ['Third side. Back to where you began.', 'Same position, but now it’s his move.'],
    ['Squeeze.', 'One of his pawns will fall.']], { g: 'win', i: 1 }) },
  { st: 3, ch: 'Endgames', id: 'vancura', i: 1, n: 'Vancura: the side defence', ph: 2, th: ['Endgame', 'Defence'], s: LINE('R7/6k1/P7/8/4K3/8/8/5r2 b - - 0 1', 'f1f6 e4d5 f6b6 d5c5 b6f6', [
    ['White’s pawn is two steps from queening. Attack it from the side.', 'His rook is stuck in front of it.'],
    ['Keep hitting it from the side.', 'Whenever the king comes close, you’ll check.', 'f6f5'],
    ['He attacks your rook. Keep your distance, along the same row.', 'The rook can never leave the corner without losing the pawn. Draw.', 'b6e6']], { g: 'draw' }) },

  { st: 4, ch: 'Calculation', id: 'quiet', n: 'Quiet killers', th: ['Trapped piece', 'Winning tactic'], s: [
    P1('Not every winning move is a check. White’s queen has wandered. Close the door.', 'r2b1rk1/3q1ppp/2n1p3/pp1pPn1Q/2pP2P1/P1P2N1P/1P3P1N/R1B2RK1 b - - 0 15', 'g7g6', 'She has nowhere to go.'),
    P1('Black threatens a lot. Find the move that wins a whole queen.', 'r1bqkb1r/2pn1ppp/p3pn2/1p2N3/2pP4/P1N1P3/1P3PPP/R1BQKB1R w KQkq - 2 8', 'e5c6', 'She has no squares at all.')] },
  { st: 4, ch: 'Calculation', id: 'calc3', n: 'Longer lines', th: ['Mate in 3', 'Deflection', 'Back rank'], s: [
    ...LINE('5k2/ppp2p2/3b4/3B1P2/7p/8/P3RP2/2q2QK1 b - - 4 37', 'd6h2 g1g2 h4h3 g2h2 c1f1', [
      ['You’re Black. The queens face each other and only his king guards f1. Lure it away.', 'He won’t take.'],
      ['Insist, with a pawn this time.', 'He has to give way.'],
      ['Collect.', 'Two offers, one queen.']]),
    ...LINE('6k1/Qp2r1pp/2p3p1/5b2/8/1P4B1/P4PPP/4rRK1 b - - 2 27', 'e1f1 g1f1 f5d3 f1g1 e7e1', [
      ['You’re Black. White’s queen is far from home. Start with a capture.', 'He took back.'],
      ['Which check leaves only one square?', 'Back he goes.'],
      ['Mate.', 'His queen watched it all from a7.']]),
    ...LINE('r1b2b1r/ppNk1p1p/3Pp2p/2p1P3/2P4q/5K1P/PP4P1/R2Q1BNn w - - 2 19', 'd1a4 b7b5 a4b5 d7d8 b5e8', [
      ['A wild one. Both kings are out in the rain, but it’s your move.', 'He blocks.'],
      ['Straight through.', 'One square left.'],
      ['Mate.', 'In a race, the side with the next check wins.']])] },
  { st: 4, ch: 'Endgames', id: 'reti', i: 1, n: 'Réti’s magic king', ph: 2, th: ['Endgame', 'Defence'], s: LINE('7K/8/k1P5/7p/8/8/8/8 w - - 0 1', 'h8g7 h5h4 g7f6 a6b6 f6e5 h4h3 e5d6', [
    ['Richard Réti’s famous study from 1921. You seem too far from both pawns. Walk towards both at once.', 'The diagonal is as quick as the straight road.'],
    ['Keep to the diagonal.', 'He has to spend a move on your pawn.'],
    ['Still both.', 'Now he runs.'],
    ['Help your own pawn.', 'Both sides queen together: a draw.']], { g: 'draw' }) },
  { st: 4, ch: 'Endgames', id: 'under', n: 'Don’t always make a queen', ph: 2, th: ['Promotion', 'Fork'], s: [
    P1('A new queen here gets mated. Promote to something that gives check.', '8/q1P1k3/8/8/8/8/6PP/7K w - - 0 1', 'c7c8n', 'A knight, with a fork.')] },
  { st: 4, ch: 'Endgames', id: 'zug', i: 1, n: 'Zugzwang', ph: 2, th: ['Endgame'], s: LINE('8/8/8/1K1p4/3P4/5k2/8/8 w - - 0 1', 'b5c6 f3e4 c6c5 e4f5 c5d5', [
    ['Both kings want to stand beside the pawns, but whoever is there with the move must give way. Come from a distance.', 'Not too close, not too far.'],
    ['He stepped in first. Now step in yourself.', 'It’s his move, and every move loses. That’s zugzwang.'],
    ['Collect.', 'Now the pawn has an escort.']], { g: 'win' }) },
  { st: 4, ch: 'Endgames', id: 'ocb', i: 1, n: 'Bishops of opposite colours', ph: 2, th: ['Endgame', 'Defence'], s: [
    P1('Two pawns down, yet it’s a draw. Find the set-up that stops both pawns for good.', '8/3k4/8/3P4/2K1P3/5B2/8/6b1 b - - 0 1', 'd7d6 g1h2', 'King and bishop both sit on dark squares, where his bishop can never go. White can’t get through.', { g: 'draw' })] },

  { st: 5, ch: 'Endgames', id: 'bnk', i: 1, n: 'Bishop and knight mate', ph: 2, th: ['Endgame'], s: LINE('6k1/5N2/5K2/8/4B3/8/8/8 w - - 0 1', 'e4f5 g8f8 f5h7 f8e8 f7e5 e8d8 f6e6 d8c7 e5d7 c7b7 h7d3 b7c6 d3a6', [
    ['Mate only works in a corner of the bishop’s colour, so h8 is no use. You must drive him to a8. First, wait with the bishop.', 'He leaves the corner.'],
    ['Take g8 away for good.', 'Along the edge he goes.'],
    ['The knight’s W-shaped walk begins. Jump to e5.', 'It guards d7 and f7.'],
    ['King forward.', 'He tries to slip out.'],
    ['Second point of the W.', 'The knight keeps him from b6 and b8.'],
    ['Bishop back to a wide diagonal.', 'He is penned in.'],
    ['Shut the last gate.', 'From here you herd him to a8. Try it in the endgame drills.']], { b: 1 }) },
  { st: 5, ch: 'Calculation', id: 'calc4', n: 'Calculate like a master', th: ['Deflection', 'Sacrifice', 'Defence'], s: [
    ...LINE('1r4rk/pR6/5p1B/3p4/5N1P/4n3/PP4PK/8 w - - 1 34', 'f4g6 g8g6 b7b8 h8h7 h6e3', [
      ['Three pieces are hanging or pinned. Work out the whole line before you touch anything.', 'He had to take.'],
      ['Now the rook, with check.', 'He steps up.'],
      ['And the quiet harvest.', 'You’ve won a piece and more.']]),
    ...LINE('3rr1k1/p4bp1/5pQp/1p6/2p3N1/2q5/P4PPP/R2R2K1 w - - 2 27', 'g4h6 g8h8 h6f7', [
      ['The g7 pawn is pinned to the king by your queen. What does that allow?', 'He runs.'],
      ['Take the bishop with check.', 'King and rook are both hit.']])] },
  { st: 5, ch: 'Endgames', id: 'kpk', i: 1, n: 'Counting to the end', ph: 2, th: ['Endgame', 'Defence'], s: [
    ...LINE('8/8/8/8/1K6/p3k3/P7/8 w - - 2 51', 'b4a3 e3d4 a3b4 d4d5 b4b5 d5d6 b5b6', [
      ['Take the pawn, but only if your king gets out of the corner in time.', 'He rushes over.'],
      ['Keep his king away from the c-column.', 'Shoulder to shoulder.'],
      ['Again.', 'He never gets past.'],
      ['Once more.', 'The pawn walks home.']], { g: 'win' }),
    ...LINE('8/8/8/4p3/2Bk1bP1/5K2/8/8 b - - 0 48', 'd4c4 f3e4 c4c5 g4g5 c5d6', [
      ['You’re Black, and you may take the bishop. Then count: can you save the e-pawn?', 'He attacks it.'],
      ['Circle back.', 'He runs with his own pawn.'],
      ['Guard yours.', 'Your extra bishop stops the pawn and wins.']], { g: 'win' })] },

].sort((a, b) => a.st - b.st);
LESSONS.forEach(l => l.i && l.s.forEach(s => { if (!s.m) s.i = 1; }));
