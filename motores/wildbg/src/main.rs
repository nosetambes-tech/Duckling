// Puente para Duckling: lee "26 casillas dado1 dado2" y devuelve las 26 casillas tras la mejor jugada.
// Usa las redes de wildbg y mira además las respuestas del rival (2 niveles).
use engine::dice::{ALL_21, Dice};
use engine::position::Position;
use logic::wildbg_api::{ScoreConfig, WildbgApi};
use std::io::{BufRead, Write};

fn main() {
    let api = WildbgApi::try_default().expect("redes neuronales");
    let config = ScoreConfig::MoneyGame;
    for line in std::io::stdin().lock().lines() {
        let Ok(line) = line else { break };
        let n: Vec<i32> = line.split_whitespace().filter_map(|x| x.parse().ok()).collect();
        if n.len() != 28 {
            println!("error entrada");
            continue;
        }
        let mut pips = [0i8; 26];
        for (i, pip) in pips.iter_mut().enumerate() {
            *pip = n[i] as i8;
        }
        let Ok(position) = Position::try_from(pips) else {
            println!("error posicion");
            continue;
        };
        let moves = api.all_moves(&position, &Dice::new(n[26] as usize, n[27] as usize), &config);
        let mut best = (f32::MIN, position);
        for (after, probabilities) in moves.into_iter().take(6) {
            let own: [i8; 26] = after.into();
            let value = if own.iter().all(|&p| p <= 0) {
                100.0 // ya sacó todas las fichas
            } else {
                let rival = after.sides_switched();
                let mut total = 0.0;
                for (dice, weight) in ALL_21.iter() {
                    let reply = api.all_moves(&rival, dice, &config);
                    total += reply.first().map_or(-probabilities.equity(), |r| r.1.equity()) * *weight as f32;
                }
                -total / 36.0
            };
            if value > best.0 {
                best = (value, after);
            }
        }
        let out: [i8; 26] = best.1.into();
        println!("{}", out.map(|p| p.to_string()).join(" "));
        std::io::stdout().flush().ok();
    }
}
