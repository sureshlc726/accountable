"""The suite never reaches another computer, such as Supabase (success criterion 1)."""

import socket

import pytest


def test_a_connection_off_this_computer_fails_the_test() -> None:
    with (
        socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock,
        pytest.raises(RuntimeError, match="Tests stay on this computer"),
    ):
        sock.connect(("203.0.113.10", 443))


def test_a_connection_on_this_computer_is_allowed() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as server:
        server.bind(("127.0.0.1", 0))
        server.listen()
        with socket.create_connection(server.getsockname(), timeout=1):
            pass
