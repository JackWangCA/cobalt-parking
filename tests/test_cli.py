import contextlib, importlib.machinery, importlib.util, io, json, os, shutil, socket, sys, tempfile, unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
loader = importlib.machinery.SourceFileLoader("cli", os.path.join(HERE, "../packaging/cobalt-parking"))
cli = importlib.util.module_from_spec(importlib.util.spec_from_loader("cli", loader))
loader.exec_module(cli)
SMS = {"TCP": {"443": {"HTTPS": True}},
       "Web": {"pi.example.ts.net:443": {"Handlers": {"/": {"Proxy": "http://127.0.0.1:8080"}}}},
       "AllowFunnel": {"pi.example.ts.net:443": True}}


def free_port():
    with socket.socket() as s:
        s.bind(("0.0.0.0", 0))
        return s.getsockname()[1]


class Cli(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir)
        shutil.copy(os.path.join(HERE, "fake-tailscale"), os.path.join(self.dir, "tailscale"))
        os.chmod(os.path.join(self.dir, "tailscale"), 0o755)
        self.state, self.port = os.path.join(self.dir, "state.json"), free_port()
        reply = lambda n, i, p, path: (200, "text/javascript" if path == "/sw.js" else "x")
        for p in [mock.patch.dict(os.environ, PATH=self.dir + ":" + os.environ["PATH"], FAKE_TS_STATE=self.state),
                  mock.patch.object(cli.os, "geteuid", lambda: 0), mock.patch.object(cli, "PORT", self.port),
                  mock.patch.object(cli, "fetch", side_effect=reply)]:
            p.start()
            self.addCleanup(p.stop)

    def save(self, cfg):
        with open(self.state, "w") as f:
            json.dump(cfg, f)

    def cfg(self):
        with open(self.state) as f:
            return json.load(f)

    def run_cli(self, *args):
        out = io.StringIO()
        with mock.patch.object(sys, "argv", ["cobalt-parking", *args]), contextlib.redirect_stdout(out):
            try:
                cli.main()
                code = 0
            except SystemExit as e:
                code = e.code or 0
        return code, out.getvalue()

    def test_setup_off_leaves_other_service_alone(self):
        self.save(SMS)
        code, out = self.run_cli("setup")
        self.assertEqual(code, 0)
        self.assertIn(f"https://pi.example.ts.net:{self.port}/", out)
        self.assertEqual(self.cfg()["Web"]["pi.example.ts.net:443"], SMS["Web"]["pi.example.ts.net:443"])
        self.assertEqual(cli.our_port(self.cfg()), self.port)
        self.assertEqual(self.run_cli("off")[0], 0)
        self.assertEqual(self.cfg(), SMS)

    def test_refuses_port_in_use(self):
        self.save(SMS)
        self.assertIn("already in use", self.run_cli("setup", "--port", "443")[0])
        self.assertEqual(self.cfg(), SMS)

    def test_refuses_port_of_a_normal_program(self):
        with socket.socket() as s:
            s.bind(("0.0.0.0", self.port))
            s.listen()
            self.assertIn("already in use", self.run_cli("setup")[0])
        self.assertFalse(os.path.exists(self.state))

    def test_setup_again_keeps_custom_port(self):
        other = free_port()
        self.assertEqual(self.run_cli("setup", "--port", str(other))[0], 0)
        self.assertEqual(self.run_cli("setup")[0], 0)
        self.assertEqual(list(self.cfg()["TCP"]), [str(other)])

    def test_changing_port_drops_the_old_one(self):
        self.run_cli("setup")
        other = free_port()
        self.assertEqual(self.run_cli("setup", "--port", str(other))[0], 0)
        self.assertEqual(list(self.cfg()["TCP"]), [str(other)])

    def test_funnel_is_kept_until_private(self):
        self.save(SMS)
        public = lambda: cli.is_public(self.cfg(), self.port)
        with mock.patch.object(cli, "FUNNEL_PORTS", (self.port,)):
            self.assertEqual(self.run_cli("setup")[0], 0)
            self.assertFalse(public())
            for args in [("setup", "--funnel"), ("setup",)]:
                code, out = self.run_cli(*args)
                self.assertEqual(code, 0)
                self.assertIn("doesn't need Tailscale", out)
                self.assertTrue(public())
            self.assertIn("public internet", self.run_cli("status")[1])
            self.assertEqual(self.run_cli("setup", "--private")[0], 0)
            self.assertFalse(public())
            self.run_cli("setup", "--funnel")
            self.run_cli("off")
        self.assertEqual(self.cfg(), SMS)

    def test_funnel_refuses_unsupported_port(self):
        self.assertIn("Funnel only works", self.run_cli("setup", "--funnel", "--port", "8444")[0])
        self.assertFalse(os.path.exists(self.state))

    def test_bad_checks_fail(self):
        for bad in [lambda *a: (200, "text/plain"), lambda *a: (404, "text/javascript"), OSError("no route")]:
            with mock.patch.object(cli, "fetch", side_effect=bad):
                self.assertIn("checks failed", self.run_cli("setup")[0])

    def test_status_when_not_served(self):
        self.assertIn("Not being served", self.run_cli("status")[0])


if __name__ == "__main__":
    unittest.main()
