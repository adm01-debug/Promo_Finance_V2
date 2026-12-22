#!/bin/bash
# uso: confirm.sh <arquivo>  — grep do caminho (sem extensão) e de cada export fora do próprio arquivo e de testes
f="$1"; rel="${f#src/}"; noext="${rel%.*}"; noext="${noext%/index}"
echo "### $f"
echo "\$ grep -rnE \"(@/|\\.\\.?/)[^'\\\"]*${noext##*/}['\\\"]\" src --include='*.ts*' | grep -v -e '$f' -e test -e spec"
grep -rnE "(@/|\.\.?/)([^'\"]*/)?${noext##*/}['\"]" src --include='*.ts' --include='*.tsx' | grep -v -e "^$f:" | grep -vE '__tests__|\.(test|spec)\.' | head -5 || true
echo "(fim)"
for n in $(grep -oE '^export (default )?(async )?(function|const|class|let|enum) [A-Za-z0-9_]+' "$f" | awk '{print $NF}' | sort -u); do
  c=$(grep -rlw "$n" src --include='*.ts' --include='*.tsx' | grep -v -e "^$f$" | grep -vE '__tests__|\.(test|spec)\.' | wc -l)
  t=$(grep -rlw "$n" src --include='*.ts' --include='*.tsx' | grep -E '__tests__|\.(test|spec)\.' | wc -l)
  echo "export $n: usos-prod=$c usos-teste=$t"
done
