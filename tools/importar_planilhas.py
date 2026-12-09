"""Importa as duas planilhas do cronograma LG para a base do Projeto LG · Cronograma.

Fonte de datas, status e observações: versão LG (dados oficiais validados).
Fonte de IDs, organização, responsável e dependências: versão Cereal Ouro.

Saídas:
    supabase/seed.sql      carga inicial para o Supabase (idempotente).
    src/data/seed.json     mesma carga, usada no modo demonstração local.

Example:
    python tools/importar_planilhas.py --lg "<Cronograma LG - Versão LG.xlsx>" \
        --co "<Cronograma LG - Versão Cereal Ouro.xlsx>"
"""

from __future__ import annotations

import argparse
import difflib
import json
import logging
import os
import re
import shutil
import tempfile
import unicodedata
from dataclasses import asdict, dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

from openpyxl import load_workbook  # noqa: E402
from openpyxl.worksheet.worksheet import Worksheet  # noqa: E402

logger = logging.getLogger(__name__)

ROOT = Path(__file__).resolve().parents[1]
ABA_LG = "14_09_Migração cadastral"
ABA_CO_IDS = "04_09v2"
ABA_CO_DEP = "04_09v_rog"
CABECALHO_LG = 11
CORES_APLICACAO = {"FF99FF66"}
CORES_MARCO = {"FF99FF66", "FFFFC000"}
ID_NOVO_INICIAL = 200
STATUS_VALIDOS = {"Não iniciado", "Em andamento", "Atrasado", "Concluído", "Não se aplica"}
CPF_RE = re.compile(r"\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}/?\d{4}-?\d{2}\b")


@dataclass
class Atividade:
    """Atividade consolidada do cronograma."""

    id: int
    ordem: int
    aplicacao: str
    grupo: str
    titulo: str
    papel: str
    organizacao: str
    responsavel: str | None
    inicio: str | None
    termino: str | None
    percentual: int
    status: str
    marco: bool
    observacao: str | None
    depende_de: list[int] = field(default_factory=list)


def _norm(texto: Any) -> str:
    """Normaliza texto para comparação (sem acento, minúsculo, espaços únicos)."""
    s = unicodedata.normalize("NFKD", str(texto or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().lower()


def _data(valor: Any) -> str | None:
    """Converte célula de data em ISO (AAAA-MM-DD)."""
    if isinstance(valor, (datetime, date)):
        return valor.strftime("%Y-%m-%d")
    return None


def _limpa_obs(*partes: Any) -> str | None:
    """Junta observações, remove marcadores soltos e mascara CPF ou CNPJ."""
    textos = [str(p).strip() for p in partes if p not in (None, "") and str(p).strip()]
    if not textos:
        return None
    texto = "\n".join(textos)
    texto = CPF_RE.sub("[documento omitido]", texto)
    return texto.replace("–", ",").replace("—", ",")


def _abrir(caminho: Path) -> Any:
    """Abre a planilha a partir de uma cópia temporária (tolera arquivo aberto no Excel)."""
    tmp = Path(tempfile.mkdtemp()) / caminho.name
    with caminho.open("rb") as src, tmp.open("wb") as dst:
        shutil.copyfileobj(src, dst)
    return load_workbook(tmp, data_only=True)


def _cor(celula: Any) -> str | None:
    """Retorna a cor de preenchimento sólida da célula, se houver."""
    fill = celula.fill
    if fill is None or fill.fill_type != "solid":
        return None
    rgb = fill.fgColor.rgb
    return rgb if isinstance(rgb, str) else None


def ler_lg(ws: Worksheet) -> list[dict[str, Any]]:
    """Lê a aba oficial da versão LG respeitando a hierarquia aplicação > grupo.

    Args:
        ws: Aba "14_09_Migração cadastral" da versão LG.

    Returns:
        Linhas de atividade com aplicação e grupo resolvidos.
    """
    linhas: list[dict[str, Any]] = []
    aplicacao, grupo = "", ""
    for r in range(CABECALHO_LG + 1, ws.max_row + 1):
        a = ws.cell(r, 1)
        titulo = a.value
        if titulo is None or str(titulo).strip() == "":
            continue
        resp = ws.cell(r, 2).value
        inicio, termino = ws.cell(r, 3).value, ws.cell(r, 4).value
        status = ws.cell(r, 6).value
        cor = _cor(a)
        sem_dados = resp is None and status is None
        if sem_dados and cor in CORES_APLICACAO:
            aplicacao = "Ponto" if "ponto" in _norm(titulo) else "Folha"
            grupo = "Implantação do Ponto" if aplicacao == "Ponto" else ""
            continue
        if sem_dados:
            grupo = str(titulo).strip()
            continue
        pct = ws.cell(r, 5).value
        linhas.append(
            {
                "linha": r,
                "aplicacao": aplicacao,
                "grupo": grupo,
                "titulo": re.sub(r"\s+", " ", str(titulo)).strip(),
                "papel": re.sub(r"\s+", " ", str(resp or "")).strip(),
                "inicio": _data(inicio),
                "termino": _data(termino),
                "percentual": round(float(pct) * 100) if isinstance(pct, (int, float)) else 0,
                "status": str(status).strip() if status else "Não iniciado",
                "marco": cor in CORES_MARCO,
                "observacao": _limpa_obs(ws.cell(r, 7).value, ws.cell(r, 8).value),
            }
        )
    return linhas


def ler_co(wb: Any) -> tuple[list[dict[str, Any]], dict[int, dict[str, Any]]]:
    """Lê IDs (04_09v2) e organização, responsável e dependências (04_09v_rog).

    Args:
        wb: Pasta de trabalho da versão Cereal Ouro.

    Returns:
        Lista de IDs ordenada e dicionário de atributos por ID.
    """
    ids: list[dict[str, Any]] = []
    for row in wb[ABA_CO_IDS].iter_rows(min_row=2, values_only=True):
        if isinstance(row[0], int):
            app = "Ponto" if "ponto" in _norm(row[1]) else "Folha"
            ids.append({"id": row[0], "aplicacao": app, "titulo": str(row[3] or "")})
    ids.sort(key=lambda x: x["id"])
    attrs: dict[int, dict[str, Any]] = {}
    for row in wb[ABA_CO_DEP].iter_rows(min_row=11, values_only=True):
        if not isinstance(row[1], int):
            continue
        dep = row[14]
        org = row[8] if row[8] in ("LG", "Cereal Ouro") else None
        resp: str | None = None
        if row[9] and "|" in str(row[9]):
            resp = str(row[9]).split("|", 1)[1].strip() or None
        attrs[row[1]] = {
            "organizacao": org,
            "responsavel": resp,
            "depende_de": [dep] if isinstance(dep, int) else [],
        }
    return ids, attrs


def _organizacao(papel: str) -> str:
    """Infere a organização pelo papel quando a versão Cereal Ouro não informa."""
    p = _norm(papel)
    if p.startswith("cliente"):
        return "Cereal Ouro"
    return "LG"


def casar(lg: list[dict[str, Any]], co: list[dict[str, Any]]) -> list[int | None]:
    """Alinha linhas da versão LG com os IDs da versão Cereal Ouro.

    Usa avanço sequencial com janela de busca, porque as duas versões seguem a
    mesma ordem e há títulos repetidos (Revisão de Cronograma, Testes e validações).

    Args:
        lg: Linhas da versão LG em ordem.
        co: IDs da versão Cereal Ouro em ordem.

    Returns:
        ID casado para cada linha da versão LG (None quando não há par).
    """
    resultado: list[int | None] = []
    j = 0
    for linha in lg:
        melhor, melhor_k = 0.0, -1
        alvo = _norm(linha["titulo"])
        for k in range(j, min(j + 6, len(co))):
            if co[k]["aplicacao"] != linha["aplicacao"]:
                continue
            ref = _norm(co[k]["titulo"])
            nota = difflib.SequenceMatcher(None, alvo, ref).ratio()
            if len(ref) >= 12 and (alvo.startswith(ref) or ref.startswith(alvo)):
                nota = max(nota, 0.95)
            if nota > melhor:
                melhor, melhor_k = nota, k
        if melhor >= 0.88:
            resultado.append(co[melhor_k]["id"])
            j = melhor_k + 1
        else:
            resultado.append(None)
    # Linhas sem par dentro de uma lacuna de IDs (ex.: 96, 97, 99, 100 ausentes
    # na versão Cereal Ouro) recebem os IDs livres da lacuna, em ordem.
    usados = {i for i in resultado if i is not None}
    for pos, valor in enumerate(resultado):
        if valor is not None:
            continue
        anterior = next((resultado[p] for p in range(pos - 1, -1, -1) if resultado[p] is not None), 0)
        posterior = next((resultado[p] for p in range(pos + 1, len(resultado)) if resultado[p] is not None), None)
        if anterior is None or posterior is None:
            continue
        livres = [i for i in range(anterior + 1, posterior) if i not in usados]
        if livres:
            resultado[pos] = livres[0]
            usados.add(livres[0])
    return resultado


def consolidar(lg_path: Path, co_path: Path) -> list[Atividade]:
    """Mescla as duas versões em uma lista única de atividades.

    Args:
        lg_path: Caminho da versão LG.
        co_path: Caminho da versão Cereal Ouro.

    Returns:
        Atividades consolidadas, ordenadas como no cronograma oficial.
    """
    lg = ler_lg(_abrir(lg_path)[ABA_LG])
    co_ids, attrs = ler_co(_abrir(co_path))
    pares = casar(lg, co_ids)
    proximo = ID_NOVO_INICIAL
    atividades: list[Atividade] = []
    for ordem, (linha, id_co) in enumerate(zip(lg, pares, strict=True), start=1):
        if id_co is None:
            id_co, proximo = proximo, proximo + 1
            logger.warning("Sem ID na versão Cereal Ouro, novo ID %s: %s", id_co, linha["titulo"])
        extra = attrs.get(id_co, {})
        status = linha["status"] if linha["status"] in STATUS_VALIDOS else "Não iniciado"
        atividades.append(
            Atividade(
                id=id_co,
                ordem=ordem,
                aplicacao=linha["aplicacao"],
                grupo=linha["grupo"],
                titulo=linha["titulo"],
                papel=linha["papel"],
                organizacao=extra.get("organizacao") or _organizacao(linha["papel"]),
                responsavel=extra.get("responsavel"),
                inicio=linha["inicio"],
                termino=linha["termino"],
                percentual=100 if status == "Concluído" else linha["percentual"],
                status=status,
                marco=linha["marco"],
                observacao=linha["observacao"],
                depende_de=list(extra.get("depende_de", [])),
            )
        )
    validos = {a.id for a in atividades}
    for a in atividades:
        perdidas = [d for d in a.depende_de if d not in validos]
        if perdidas:
            logger.warning("ID %s depende de IDs inexistentes %s, descartados", a.id, perdidas)
        a.depende_de = [d for d in a.depende_de if d in validos and d != a.id]
    return atividades


def _sql(valor: Any) -> str:
    """Formata literal SQL seguro (aspas simples escapadas)."""
    if valor is None:
        return "null"
    if isinstance(valor, bool):
        return "true" if valor else "false"
    if isinstance(valor, int):
        return str(valor)
    return "'" + str(valor).replace("'", "''") + "'"


def gerar_sql(atividades: list[Atividade]) -> str:
    """Gera seed.sql idempotente (upsert por ID)."""
    cols = "id, ordem, aplicacao, grupo, titulo, papel, organizacao, responsavel, inicio, termino, percentual, status, marco, observacao"
    linhas = [
        "-- Gerado por tools/importar_planilhas.py. Não editar à mão.",
        "begin;",
        "select set_config('app.autor', 'Importação das planilhas', true);",
    ]
    for a in atividades:
        vals = ", ".join(
            _sql(v)
            for v in (a.id, a.ordem, a.aplicacao, a.grupo, a.titulo, a.papel, a.organizacao, a.responsavel)
        )
        vals += f", {_sql(a.inicio)}::date, {_sql(a.termino)}::date, {a.percentual}, {_sql(a.status)}, {_sql(a.marco)}, {_sql(a.observacao)}"
        linhas.append(
            f"insert into public.atividades ({cols}) values ({vals}) on conflict (id) do update set "
            "ordem = excluded.ordem, aplicacao = excluded.aplicacao, grupo = excluded.grupo, titulo = excluded.titulo, "
            "papel = excluded.papel, organizacao = excluded.organizacao, responsavel = excluded.responsavel, "
            "inicio = excluded.inicio, termino = excluded.termino, percentual = excluded.percentual, "
            "status = excluded.status, marco = excluded.marco, observacao = excluded.observacao;"
        )
    linhas.append("delete from public.dependencias;")
    for a in atividades:
        for d in a.depende_de:
            linhas.append(f"insert into public.dependencias (atividade_id, depende_de) values ({a.id}, {d});")
    linhas.append("commit;")
    return "\n".join(linhas) + "\n"


def main() -> None:
    """Ponto de entrada da linha de comando."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--lg", type=Path, default=os.getenv("PLANILHA_LG"), required=os.getenv("PLANILHA_LG") is None)
    parser.add_argument("--co", type=Path, default=os.getenv("PLANILHA_CO"), required=os.getenv("PLANILHA_CO") is None)
    args = parser.parse_args()

    atividades = consolidar(Path(args.lg), Path(args.co))
    (ROOT / "supabase").mkdir(exist_ok=True)
    (ROOT / "supabase" / "seed.sql").write_text(gerar_sql(atividades), encoding="utf-8")
    destino = ROOT / "src" / "data" / "seed.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "gerado_em": datetime.now().isoformat(timespec="seconds"),
        "fonte": {"lg": Path(args.lg).name, "co": Path(args.co).name},
        "atividades": [asdict(a) for a in atividades],
    }
    destino.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    ids = [a.id for a in atividades]
    if len(ids) != len(set(ids)):
        raise ValueError("IDs duplicados na consolidação")
    logger.info(
        "%s atividades, %s dependências, %s marcos",
        len(atividades),
        sum(len(a.depende_de) for a in atividades),
        sum(a.marco for a in atividades),
    )


if __name__ == "__main__":
    main()
