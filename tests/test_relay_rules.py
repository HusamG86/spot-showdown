#!/usr/bin/env python3
"""Unit tests for pure relay rules and input sanitizers."""
import importlib.util
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SERVER_PATH = os.path.normpath(os.path.join(HERE, "..", "server", "multiplayer_server.py"))

spec = importlib.util.spec_from_file_location("multiplayer_server", SERVER_PATH)
relay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(relay)


class TestRelayRules(unittest.TestCase):
    def test_winner_regulation(self):
        self.assertEqual(relay.winner({"score": [3, 1], "kicks": [5, 5], "kicksPerSide": 5}), 0)
        self.assertEqual(relay.winner({"score": [1, 3], "kicks": [5, 5], "kicksPerSide": 5}), 1)

    def test_winner_early_clinch(self):
        self.assertEqual(relay.winner({"score": [3, 0], "kicks": [3, 3], "kicksPerSide": 5}), 0)
        self.assertEqual(relay.winner({"score": [0, 3], "kicks": [3, 3], "kicksPerSide": 5}), 1)

    def test_winner_sudden_death(self):
        self.assertIsNone(relay.winner({"score": [3, 2], "kicks": [6, 5], "kicksPerSide": 5}))
        self.assertIsNone(relay.winner({"score": [2, 3], "kicks": [5, 6], "kicksPerSide": 5}))
        self.assertEqual(relay.winner({"score": [4, 3], "kicks": [6, 6], "kicksPerSide": 5}), 0)
        self.assertEqual(relay.winner({"score": [3, 4], "kicks": [6, 6], "kicksPerSide": 5}), 1)

    def test_winner_ties(self):
        self.assertIsNone(relay.winner({"score": [0, 0], "kicks": [5, 5], "kicksPerSide": 5}))
        self.assertIsNone(relay.winner({"score": [3, 3], "kicks": [6, 6], "kicksPerSide": 5}))

    def test_clean_helpers(self):
        self.assertEqual(relay.clean_room("ab-cd 12"), "ABCD2")
        self.assertEqual(relay.clean_room("ab-cd 23"), "ABCD23")
        self.assertEqual(relay.clean_name(" a!b ", "P"), "AB")
        self.assertEqual(relay.clean_name("   ", "PLAYER 1"), "PLAYER 1")
        self.assertEqual(relay.clean_num("200", 9), 99)
        self.assertEqual(relay.clean_num("x", 9), 9)
        self.assertEqual(relay.clean_kit("9"), 9)
        self.assertEqual(relay.clean_kit("40"), 9)
        self.assertEqual(relay.clean_kit("x"), 0)
        self.assertEqual(relay.clean_shot_seconds(15), 15)
        self.assertEqual(relay.clean_shot_seconds(99), 10)
        self.assertEqual(relay.clean_token("a" * 32), "a" * 32)
        self.assertEqual(relay.clean_token("xyz"), "")


class TestRelayNewRules(unittest.TestCase):
    def test_power_shot_resolution(self):
        relay.rand = lambda: 0.0          # every roll succeeds the "lucky" branch
        self.assertEqual(relay.resolve_shot(1, 1, True), ("goal", True))   # beats a correct save
        self.assertEqual(relay.resolve_shot(1, 2, True), ("miss", False))  # skied
        relay.rand = lambda: 0.99
        self.assertEqual(relay.resolve_shot(1, 1, True), ("save", False))
        self.assertEqual(relay.resolve_shot(1, 2, True), ("goal", False))
        self.assertEqual(relay.resolve_shot(1, 1, False), ("save", False))
        self.assertEqual(relay.resolve_shot(0, 2, False), ("goal", False))

    def test_power_shot_is_neutral_against_a_random_keeper(self):
        # Offline a normal shot scores 0.95*2/3 = 0.633; online (no random misses) 0.667.
        # A power shot sits between them, so it only pays when you read the keeper.
        power = relay.POWER_BEAT / 3 + (1 - relay.POWER_MISS) * 2 / 3
        self.assertLess(abs(power - 0.633), 0.02)
        self.assertLess(abs(power - 0.667), 0.02)

    def test_client_address_uses_proxy_header_only_when_trusted(self):
        headers = {"x-forwarded-for": "6.6.6.6, 1.2.3.4"}
        relay.set_trust_proxy(False)
        self.assertEqual(relay.client_address("10.0.0.1", headers), "10.0.0.1")
        relay.set_trust_proxy(True)
        self.assertEqual(relay.client_address("10.0.0.1", headers), "1.2.3.4")   # right-most = added by our proxy
        self.assertEqual(relay.client_address("10.0.0.1", {}), "10.0.0.1")
        relay.set_trust_proxy(False)


if __name__ == "__main__":
    unittest.main()
