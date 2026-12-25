#!/bin/sh
# Fetches the CC0 human model this project builds its figure from (MakeHuman core assets, about 10 MB).
# https://github.com/makehumancommunity/makehuman, assets released under CC0 1.0.
set -e
mkdir -p "$(dirname "$0")/../assets/body-source"
cd "$(dirname "$0")/../assets/body-source"
base=https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data
list="3dobjs/base.obj rigs/default.mhskel rigs/default_weights.mhw"
for sex in male female; do
  for origin in caucasian asian african; do list="$list targets/macrodetails/$origin-$sex-young.target"; done
  for build in averagemuscle-minweight averagemuscle-maxweight maxmuscle-averageweight maxmuscle-minweight maxmuscle-maxweight minmuscle-averageweight minmuscle-minweight minmuscle-maxweight; do
    list="$list targets/macrodetails/universal-$sex-young-$build.target"
  done
done
for f in $list; do [ -s "$(basename "$f")" ] || echo "$base/$f"; done | xargs -n1 -P8 sh -c 'curl -sfL --retry 2 -m 60 -O "$0" || echo "missing $0"'
ls | wc -l
