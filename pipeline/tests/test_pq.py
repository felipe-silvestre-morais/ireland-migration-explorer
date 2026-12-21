"""Citizenship process figures come from official Dáil written answers; every figure must appear in its answer."""
from pipeline.pq_figures import ANSWERS, FIGURES, answer_text
from pipeline.tests.test_outputs import load


def test_every_figure_appears_in_its_official_answer():
    for f in FIGURES:
        text = answer_text(f["answer"])
        assert f"{f['value']:,}" in text, f


def test_each_answer_is_a_justice_minister_reply():
    for key in ANSWERS:
        assert "Minister for Justice" in answer_text(key), key


def test_process_dataset_uses_latest_answers():
    rows = {(r[0], r[1]): r[-1] for r in load("cit_process")["rows"]}
    assert rows[(2025, "Applications received")] == 41_511
    assert rows[(2024, "Applications received")] == 32_558  # revised from 27,032 in an earlier answer
    assert rows[(2025, "Certificates issued")] == 31_337
    assert rows[(2018, "Refused")] == 1_252
    assert not any(r[0] == 2026 for r in load("cit_process")["rows"])  # part-year left out of the trend


def test_backlog_bands_add_up_to_the_stated_total():
    rows = load("cit_backlog")["rows"]
    assert sum(r[-1] for r in rows) == 61_391


def test_quoted_facts_appear_in_their_answers():
    from pipeline.pq_figures import FACTS
    for f in FACTS:
        assert f["text"] in answer_text(f["answer"]), f
