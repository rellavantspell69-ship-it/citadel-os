from fastapi.testclient import TestClient

from pokenet.api import create_app


def test_research_stream_replays_without_changing_bank_state():
    with TestClient(create_app()) as client:
        session = client.post("/api/sessions").json()
        path = f"/api/sessions/{session['id']}"
        response = client.post(path + "/research/runs", json={"ticks": 4, "seed": 23})
        assert response.status_code == 200, response.text
        result = response.json()
        with client.websocket_connect(path + f"/research/runs/{result['id']}/stream") as socket:
            socket.send_json({"tick": 2})
            frame = socket.receive_json()
            assert frame["tick"] == 2 and frame["events"]
            assert all(event["simulationId"] == result["id"] for event in frame["events"])
            socket.send_json({"tick": 0})
            assert socket.receive_json()["metrics"]["confirmed"] == 0
            socket.send_json({"tick": 2})
            assert socket.receive_json() == frame
        assert client.get(path).json()["simulation"] == session["simulation"]
        response = client.post(path + "/research/benchmarks?experiment=scale", json={"ticks": 4})
        assert response.status_code == 200, response.text
        assert len(response.json()["rows"]) == 9

def test_benchmark_pairs_each_seed_and_limits_batch_size():
    with TestClient(create_app()) as client:
        session = client.post("/api/sessions").json()["id"]
        path = f"/api/sessions/{session}/research/benchmarks"
        assert client.post(path + "?seed_count=6", json={"ticks": 2}).status_code == 422
        response = client.post(path + "?seed_count=3", json={"ticks": 2, "seed": 4294967295})
        assert response.status_code == 200, response.text
        rows = response.json()["rows"]
        assert len(rows) == 9
        assert {row["settings"]["seed"] for row in rows} == {4294967295, 0, 1}
        for seed in (4294967295, 0, 1):
            paired = [row for row in rows if row["settings"]["seed"] == seed]
            assert {row["mode"] for row in paired} == {"baseline", "static", "adaptive"}
            assert len({row["traceHash"] for row in paired}) == 1
        assert len({row["traceHash"] for row in rows}) == 3
