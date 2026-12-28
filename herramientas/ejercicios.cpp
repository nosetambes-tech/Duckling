// Busca posiciones de entrenamiento. Salida por línea: nivel|FEN|solución
// g++ -O3 -o gen herramientas/ejercicios.cpp && ./gen <semilla> <cantidad por nivel>
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <random>
#include <set>
#include <string>
#include <vector>
using std::string;
using std::vector;

struct Pos { char b[64]; bool white; int ep, castle, half, full; };
struct Move { int from, to; char promo; bool ep, castle, dbl; };
struct List { Move m[256]; int n = 0; void add(int f, int t, char p = 0, bool ep = 0, bool c = 0, bool d = 0) { m[n++] = {f, t, p, ep, c, d}; }
  Move* begin() { return m; } Move* end() { return m + n; } };

static int val(char p) { switch (tolower(p)) { case 'p': return 1; case 'n': case 'b': return 3; case 'r': return 5; case 'q': return 9; } return 0; }
static bool mine(const Pos& s, char p) { return p && (isupper(p) != 0) == s.white; }
static bool theirs(const Pos& s, char p) { return p && (isupper(p) != 0) != s.white; }
static int at(int i, int df, int dr) { int f = i % 8 + df, r = i / 8 + dr; return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f; }
static const int KN[8][2] = {{1,2},{2,1},{-1,2},{-2,1},{1,-2},{2,-1},{-1,-2},{-2,-1}};
static const int ALL[8][2] = {{1,1},{1,-1},{-1,1},{-1,-1},{1,0},{-1,0},{0,1},{0,-1}};

static bool attacked(const Pos& s, int sq, bool byWhite) {
  auto P = [&](char c) { return byWhite ? (char)toupper(c) : c; };
  for (int df = -1; df <= 1; df += 2) { int t = at(sq, df, byWhite ? 1 : -1); if (t >= 0 && s.b[t] == P('p')) return true; }
  for (auto& d : KN) { int t = at(sq, d[0], d[1]); if (t >= 0 && s.b[t] == P('n')) return true; }
  for (int k = 0; k < 8; k++) {
    int t = at(sq, ALL[k][0], ALL[k][1]);
    if (t >= 0 && s.b[t] == P('k')) return true;
    while (t >= 0) {
      char p = s.b[t];
      if (p) { if (p == P(k < 4 ? 'b' : 'r') || p == P('q')) return true; break; }
      t = at(t, ALL[k][0], ALL[k][1]);
    }
  }
  return false;
}
static int king(const Pos& s, bool white) { char k = white ? 'K' : 'k'; for (int i = 0; i < 64; i++) if (s.b[i] == k) return i; return -1; }
static bool inCheck(const Pos& s) { return attacked(s, king(s, s.white), !s.white); }

static Pos apply(const Pos& s, const Move& m) {
  Pos n = s; char p = s.b[m.from]; bool cap = s.b[m.to] || m.ep;
  n.b[m.to] = m.promo ? (s.white ? toupper(m.promo) : m.promo) : p; n.b[m.from] = 0;
  if (m.ep) n.b[m.to + (s.white ? 8 : -8)] = 0;
  if (m.castle) { bool ks = m.to > m.from; int rf = ks ? m.from + 3 : m.from - 4, rt = ks ? m.from + 1 : m.from - 1; n.b[rt] = n.b[rf]; n.b[rf] = 0; }
  for (int sq : {m.from, m.to}) n.castle &= sq == 60 ? ~3 : sq == 4 ? ~12 : sq == 63 ? ~1 : sq == 56 ? ~2 : sq == 7 ? ~4 : sq == 0 ? ~8 : ~0;
  n.white = !s.white; n.ep = m.dbl ? (m.from + m.to) / 2 : -1;
  n.half = cap || tolower(p) == 'p' ? 0 : s.half + 1; n.full = s.full + (s.white ? 0 : 1);
  return n;
}

static void pseudo(const Pos& s, List& out) {
  for (int i = 0; i < 64; i++) {
    char p = s.b[i]; if (!mine(s, p)) continue;
    char t = tolower(p);
    if (t == 'p') {
      int d = s.white ? -1 : 1, start = s.white ? 6 : 1, last = s.white ? 0 : 7;
      auto add = [&](int to) { if (to / 8 == last) for (char pr : {'q','r','b','n'}) out.add(i, to, pr); else out.add(i, to); };
      int one = at(i, 0, d);
      if (one >= 0 && !s.b[one]) { add(one); int two = at(i, 0, 2 * d); if (i / 8 == start && !s.b[two]) out.add(i, two, 0, 0, 0, 1); }
      for (int df = -1; df <= 1; df += 2) { int to = at(i, df, d); if (to < 0) continue; if (theirs(s, s.b[to])) add(to); else if (to == s.ep) out.add(i, to, 0, 1); }
      continue;
    }
    if (t == 'n') { for (auto& d : KN) { int to = at(i, d[0], d[1]); if (to >= 0 && !mine(s, s.b[to])) out.add(i, to); } continue; }
    bool slide = t != 'k';
    for (int k = t == 'r' ? 4 : 0; k < (t == 'b' ? 4 : 8); k++) {
      int to = at(i, ALL[k][0], ALL[k][1]);
      while (to >= 0) {
        if (!mine(s, s.b[to])) out.add(i, to);
        if (s.b[to] || !slide) break;
        to = at(to, ALL[k][0], ALL[k][1]);
      }
    }
    if (t == 'k') {
      int home = s.white ? 60 : 4, K = s.white ? 1 : 4, Q = s.white ? 2 : 8; char R = s.white ? 'R' : 'r'; bool them = !s.white;
      if (i == home && !attacked(s, home, them)) {
        if ((s.castle & K) && s.b[home+3] == R && !s.b[home+1] && !s.b[home+2] && !attacked(s, home+1, them)) out.add(i, home+2, 0, 0, 1);
        if ((s.castle & Q) && s.b[home-4] == R && !s.b[home-1] && !s.b[home-2] && !s.b[home-3] && !attacked(s, home-1, them)) out.add(i, home-2, 0, 0, 1);
      }
    }
  }
}
static void legal(const Pos& s, List& out) {
  List all; pseudo(s, all);
  int k = king(s, s.white);
  for (auto& m : all) { Pos n = apply(s, m); if (!attacked(n, m.from == k ? m.to : k, !s.white)) out.m[out.n++] = m; }
}
static bool anyLegal(const Pos& s) { List l; legal(s, l); return l.n > 0; }
static bool isMate(const Pos& s) { return inCheck(s) && !anyLegal(s); }
static vector<Move> mates1(const Pos& s) { List l; legal(s, l); vector<Move> r; for (auto& m : l) if (isMate(apply(s, m))) r.push_back(m); return r; }
static bool hasMate1(const Pos& s) { List l; legal(s, l); for (auto& m : l) if (isMate(apply(s, m))) return true; return false; }
static bool forced2(const Pos& s, const Move& m) {
  Pos n = apply(s, m); List r; legal(n, r);
  if (!r.n) return false;
  for (auto& x : r) if (!hasMate1(apply(n, x))) return false;
  return true;
}
static int material(const Pos& s) { int t = 0; for (int i = 0; i < 64; i++) if (s.b[i]) t += mine(s, s.b[i]) ? val(s.b[i]) : -val(s.b[i]); return t; }
static void order(const Pos& s, List& l) { std::stable_sort(l.begin(), l.end(), [&](const Move& a, const Move& b) { return (s.b[a.to] ? val(s.b[a.to]) + 1 : 0) > (s.b[b.to] ? val(s.b[b.to]) + 1 : 0); }); }
static int quiet(const Pos& s, int a, int b, int depth = 6) {
  int best = material(s);
  if (best >= b || !depth) return best;
  a = std::max(a, best);
  List l; legal(s, l);
  if (!l.n) return inCheck(s) ? -1000 : 0;
  order(s, l);
  for (auto& m : l) {
    if (!s.b[m.to]) continue;
    int v = -quiet(apply(s, m), -b, -a, depth - 1);
    if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
  }
  return best;
}
static int search(const Pos& s, int depth, int a, int b) {
  if (!depth) return quiet(s, a, b);
  List l; legal(s, l);
  if (!l.n) return inCheck(s) ? -1000 - depth : 0;
  order(s, l);
  int best = -100000;
  for (auto& m : l) {
    int v = -search(apply(s, m), depth - 1, -b, -a);
    if (v > best) { best = v; if (v > a) a = v; if (a >= b) break; }
  }
  return best;
}
// Jugadas que ganan al menos `need` puntos; se detiene al hallar dos
static vector<Move> winning(const Pos& s, int depth, int need) {
  List l; legal(s, l); order(s, l); vector<Move> r; int goal = material(s) + need;
  for (auto& m : l) { if (-search(apply(s, m), depth, -100000, -goal + 1) >= goal) { r.push_back(m); if (r.size() > 1) break; } }
  return r;
}
static bool same(const Move& a, const Move& b) { return a.from == b.from && a.to == b.to && a.promo == b.promo; }
static int targets(const Pos& s, const Move& m) {
  Pos n = apply(s, m), again = n; again.white = s.white; again.ep = -1;
  int mover = val(n.b[m.to]), hits = 0;
  List l; legal(again, l);
  for (auto& x : l) if (x.from == m.to && again.b[x.to] && val(again.b[x.to]) > mover) hits++;
  return hits + (inCheck(n) ? 1 : 0);
}
static bool offered(const Pos& s, const Move& m) {
  Pos n = apply(s, m);
  if (val(s.b[m.from]) - (s.b[m.to] ? val(s.b[m.to]) : 0) < 2) return false;
  List l; legal(n, l); for (auto& r : l) if (r.to == m.to) return true;
  return false;
}
static string name(int i) { return string(1, 'a' + i % 8) + std::to_string(8 - i / 8); }
static string fen(const Pos& s) {
  string o;
  for (int r = 0; r < 8; r++) { int n = 0; for (int f = 0; f < 8; f++) { char p = s.b[r*8+f]; if (!p) n++; else { if (n) o += std::to_string(n); n = 0; o += p; } } if (n) o += std::to_string(n); if (r < 7) o += '/'; }
  string c; if (s.castle & 1) c += 'K'; if (s.castle & 2) c += 'Q'; if (s.castle & 4) c += 'k'; if (s.castle & 8) c += 'q';
  return o + (s.white ? " w " : " b ") + (c.empty() ? "-" : c) + " " + (s.ep < 0 ? "-" : name(s.ep)) + " " + std::to_string(s.half) + " " + std::to_string(s.full);
}

static std::mt19937 gen;
static double rnd() { return std::uniform_real_distribution<double>(0, 1)(gen); }
static std::map<string, int> found;
static std::set<string> seen;
static int want = 100;
static bool need(const string& id) { return found[id] < want; }
static void emit(const string& id, const Pos& s, const Move* m) {
  string f = fen(s), key = f.substr(0, f.find(' '));
  if (!seen.insert(key).second) return;
  found[id]++;
  printf("%s|%s|%s\n", id.c_str(), f.c_str(), m ? (name(m->from) + name(m->to) + (m->promo ? string(1, m->promo) : "")).c_str() : "");
  fflush(stdout);
}

// Devuelve true si la posición sirvió para ese nivel
static bool test(const string& id, const Pos& s, int pieces) {
  if (id == "captura") {
    if (inCheck(s) || pieces > 24) return false;
    List l; legal(s, l); vector<Move> fr;
    for (auto& m : l) if (s.b[m.to] && val(s.b[m.to]) >= 3) {
      Pos n = apply(s, m); List r; legal(n, r); bool def = false; for (auto& x : r) if (x.to == m.to) def = true;
      if (!def) fr.push_back(m);
    }
    if (fr.size() != 1) return false;
    auto w = winning(s, 2, 3); if (w.size() != 1 || !same(w[0], fr[0])) return false;
    emit(id, s, &fr[0]); return true;
  }
  if (id == "mate1" || id == "mate1b") {
    if (id == "mate1" ? pieces > 16 : pieces < 22) return false;
    auto m = mates1(s); if (m.size() != 1) return false;
    emit(id, s, &m[0]); return true;
  }
  if (id == "caballo" || id == "doble") {
    if (inCheck(s)) return false;
    bool knight = id == "caballo";
    List l; legal(s, l); vector<Move> forks;
    for (auto& m : l) { char t = tolower(s.b[m.from]); if ((knight ? t == 'n' : t != 'n' && t != 'k') && !s.b[m.to] && targets(s, m) >= 2) forks.push_back(m); }
    if (forks.empty() || hasMate1(s)) return false;
    auto best = winning(s, 3, 2);
    if (best.size() != 1) return false;
    bool isFork = false; for (auto& f : forks) if (same(f, best[0])) isFork = true;
    if (!isFork || winning(s, 3, 1).size() != 1 || (knight && winning(s, 3, 3).size() != 1)) return false;
    emit(id, s, &best[0]); return true;
  }
  if (id == "mate2" || id == "sacrificio") {
    if ((id == "mate2" && pieces > 20) || hasMate1(s)) return false;
    List l; legal(s, l); vector<Move> f;
    for (auto& m : l) if (forced2(s, m)) { f.push_back(m); if (f.size() > 1) return false; }
    if (f.size() != 1 || offered(s, f[0]) != (id == "sacrificio")) return false;
    emit(id, s, &f[0]); return true;
  }
  return false;
}

// Posición suelta: rey rival cerca del borde y pocas piezas
static bool sparse(Pos& s) {
  memset(s.b, 0, 64); s.white = rnd() < .5; s.ep = -1; s.castle = 0; s.half = 0; s.full = 1;
  auto up = [](char c) { return (char)toupper(c); };
  auto own = [&](char c) { return s.white ? up(c) : c; };
  auto foe = [&](char c) { return s.white ? c : up(c); };
  auto put = [&](char p, auto ok) { for (int n = 0; n < 200; n++) { int i = gen() % 64; if (s.b[i] || !ok(i) || (tolower(p) == 'p' && (i < 8 || i > 55))) continue; s.b[i] = p; return i; } return -1; };
  auto any = [](int) { return true; };
  int k = put(foe('k'), [](int i) { return i < 16 || i > 47 || i % 8 == 0 || i % 8 == 7; });
  auto near = [&](int i) { return abs(i % 8 - k % 8) <= 2 && abs(i / 8 - k / 8) <= 2; };
  if (put(own('k'), [&](int i) { return !near(i); }) < 0) return false;
  for (int i = 2 + gen() % 3; i; i--) put(own("qrrbnnp"[gen() % 7]), any);
  for (int i = 1 + gen() % 2; i; i--) put(foe('p'), near);
  for (int i = 1 + gen() % 3; i; i--) put(foe("qrbnpp"[gen() % 6]), any);
  Pos other = s; other.white = !s.white;
  return !inCheck(other) && !inCheck(s) && anyLegal(s);
}

int main(int argc, char** argv) {
  gen.seed(argc > 1 ? atoi(argv[1]) : 1);
  want = argc > 2 ? atoi(argv[2]) : 100;
  const vector<string> loose = {"sacrificio", "mate2", "mate1", "caballo", "doble"};
  const vector<string> played = {"captura", "mate1b", "caballo", "doble", "mate2", "mate1", "sacrificio"};
  auto pending = [&] { for (auto& id : played) if (need(id)) return true; return false; };

  // Finales: rey rival solo contra dos torres, dama o torre (rey cerca del centro)
  for (auto& e : vector<std::pair<string, string>>{{"torres", "RR"}, {"dama", "Q"}, {"torre", "R"}}) {
    while (need(e.first)) {
      Pos s; memset(s.b, 0, 64); s.white = true; s.ep = -1; s.castle = 0; s.half = 0; s.full = 1;
      auto place = [&](char p) { int i; do i = gen() % 64; while (s.b[i]); s.b[i] = p; return i; };
      auto dist = [](int a, int b) { return std::max(abs(a % 8 - b % 8), abs(a / 8 - b / 8)); };
      int k = place('k'), K = place('K'); vector<int> own; for (char p : e.second) own.push_back(place(p));
      bool ok = fabs(k % 8 - 3.5) <= 2 && fabs(k / 8 - 3.5) <= 2 && dist(k, K) >= 3;
      for (int i : own) if (dist(i, k) < 3) ok = false;
      Pos other = s; other.white = false;
      if (ok && !inCheck(other) && !hasMate1(s)) emit(e.first, s, nullptr);
    }
  }

  while (pending()) {
    // 1) unas posiciones sueltas
    for (int n = 0; n < 4000 && pending(); n++) {
      Pos s; if (!sparse(s)) continue;
      int pieces = 0; for (char p : s.b) if (p) pieces++;
      for (auto& id : loose) {
        if (!need(id) || ((id == "caballo" || id == "doble") && abs(material(s)) > 4)) continue;
        if (test(id, s, pieces)) break;
      }
    }
    // 2) una partida "de principiante": capturas con sentido y bastante azar
    Pos s; memset(s.b, 0, 64); s.white = true; s.ep = -1; s.castle = 15; s.half = 0; s.full = 1;
    const char* back = "rnbqkbnr";
    for (int f = 0; f < 8; f++) { s.b[f] = back[f]; s.b[8+f] = 'p'; s.b[48+f] = 'P'; s.b[56+f] = toupper(back[f]); }
    std::set<string> used; double noise = 1 + rnd() * 5;
    for (int ply = 0; ply < 140; ply++) {
      List l; legal(s, l);
      if (!l.n || s.half >= 40) break;
      int pieces = 0; for (char p : s.b) if (p) pieces++;
      if (ply > 10) for (auto& id : played) if (need(id) && !used.count(id) && test(id, s, pieces)) used.insert(id);
      Move best = l.m[0]; double top = -1e9;
      for (auto& m : l) {
        double v = -quiet(apply(s, m), -100000, 100000, 3) + rnd() * noise + (tolower(s.b[m.from]) == 'p' ? .3 : 0) + (m.castle ? 2 : 0);
        if (v > top) { top = v; best = m; }
      }
      s = apply(s, best);
    }
  }
}
