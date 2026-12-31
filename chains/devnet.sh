#!/usr/bin/env bash
# Run personally. Localnet IDs and any pre-existing Solana CLI defaults stay untouched.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
rpc=https://api.devnet.solana.com
keys="$HOME/.voyara-devnet"
payer="$keys/deployer.json"
build="$PWD/build/devnet"
programs=(temporary_access_nft emergency_alert efir)
cli(){ solana --url "$rpc" --keypair "$payer" --commitment confirmed "$@"; }
new_key(){
  if [[ ! -e "$1" ]]; then
    solana-keygen new --silent --no-bip39-passphrase --outfile "$1"
  fi
  test -f "$1" && test ! -L "$1" || exit 1
}
case "${1:-}" in
 setup)
   mkdir -p "$keys"
   test ! -L "$keys"
   chmod 700 "$keys"
   new_key "$payer"
   for name in "${programs[@]}"; do new_key "$keys/$name.json"; done
   echo "Devnet fee payer and upgrade authority (public address)"
   solana-keygen pubkey "$payer"
   exit 0;;
 balance|build|verify|deploy) ;;
 *) echo 'Use setup, balance, build, deploy PROGRAM, or verify PROGRAM';exit 2;;
esac
test -f "$payer" || { echo 'Run setup first';exit 1; }
if [[ $1 == build ]]; then
  tools="$PWD/.cache/compiler"
  test -x "$tools/rust/bin/cargo" || { echo "Install the pinned SBF toolchain per README first";exit 1; }
  export PATH="$tools/rust/bin:$tools/llvm/bin:$PATH"
  export CARGO_HOME="$PWD/.cache/devnet-cargo"
  mkdir -p "$build"
  cp Cargo.toml Cargo.lock "$build/"
  for name in "${programs[@]}";do
    pkg=${name//_/-}
    mkdir -p "$build/programs/$pkg/src"
    cp "programs/$pkg/Cargo.toml" "$build/programs/$pkg/"
    id=$(solana-keygen pubkey "$keys/$name.json")
    sed "s/^declare_id!(.*);/declare_id!(\"$id\");/" "programs/$pkg/src/lib.rs" > "$build/programs/$pkg/src/lib.rs"
    grep -Fx "declare_id!(\"$id\");" "$build/programs/$pkg/src/lib.rs"
  done
  cd "$build"
  cargo build --release --locked --target sbpf-solana-solana
  shasum -a 256 target/sbpf-solana-solana/release/*.so > binaries.sha256
  exit 0
fi
[[ $(cli genesis-hash) == EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG ]] || { echo 'Devnet identity check failed';exit 1; }
if [[ $1 == balance ]]; then cli balance;exit 0;fi
case "${2:-}" in temporary_access_nft|emergency_alert|efir) name=$2;; *) echo "Choose one of ${programs[*]}";exit 2;;esac
key="$keys/$name.json"
id=$(solana-keygen pubkey "$key")
cd "$build"
shasum -a 256 -c binaries.sha256
file="target/sbpf-solana-solana/release/$name.so"
grep -Fx "declare_id!(\"$id\");" "programs/${name//_/-}/src/lib.rs"
if [[ $1 == deploy ]]; then
  size=$(wc -c < "$file" | tr -d ' ')
  cli balance
  cli rent "$((size+45))"
  echo "Devnet only. Deploy $name as $id with authority $(solana-keygen pubkey "$payer")"
  read -r -p "Enter the exact program name to authorize: " answer
  [[ "$answer" == "$name" ]] || exit 1
  new_key "$keys/$name-buffer.json"
  cli program deploy --buffer "$keys/$name-buffer.json" "$file" --program-id "$key" --upgrade-authority "$payer" --max-len "$size"
fi
cli program show "$id"
out=$(mktemp -d)
cli program dump "$id" "$out/$name.so"
cmp "$file" "$out/$name.so"
echo "Matching binary at https://explorer.solana.com/address/$id?cluster=devnet"
