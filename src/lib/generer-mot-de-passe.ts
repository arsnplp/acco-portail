/** Mot de passe lisible au téléphone : 12 caractères sans 0/O ni 1/l/I, avec des lettres et des chiffres (navigateur uniquement). */
export function genererMotDePasse() {
  const lettres = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ", chiffres = "23456789";
  const tirage = new Uint32Array(12);
  crypto.getRandomValues(tirage);
  return Array.from(tirage, (n, i) => (i % 4 === 3 ? chiffres[n % chiffres.length] : lettres[n % lettres.length])).join("");
}
