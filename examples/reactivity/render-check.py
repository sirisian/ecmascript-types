"""Optional offscreen Qt 5 gate. Run with Python 3, PyQt5 and Node available."""
import json
import os
import subprocess
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
from PyQt5.QtCore import Qt
from PyQt5.QtTest import QTest
from PyQt5.QtWidgets import QApplication, QComboBox, QLineEdit, QVBoxLayout, QWidget

frames = json.loads(subprocess.check_output(["node", Path(__file__).with_suffix(".mjs")]))
app = QApplication([])
form = QWidget()
layout = QVBoxLayout(form)
widgets = {}
listeners = {}
form.show()
form.activateWindow()
counts = []
for index, frame in enumerate(frames):
    active = {c["id"] for c in frame["controls"]}
    for key in set(widgets) - active:
        widget = widgets.pop(key)
        signal, handle = listeners.pop(key)
        signal.disconnect(handle)
        assert widget.receivers(signal) == 0
        layout.removeWidget(widget)
        widget.hide()
    for i, c in enumerate(frame["controls"]):
        key = c["id"]
        field = c["type"] == "input"
        if key not in widgets:
            widget = QLineEdit() if field else QComboBox()
            widgets[key] = widget
            assert c["change"]
            signal = widget.textEdited if field else widget.activated
            listeners[key] = (signal, signal.connect(lambda value: None))
        widget = widgets[key]
        if layout.indexOf(widget) != i:
            layout.insertWidget(i, widget)
        if field:
            start, size = widget.selectionStart(), len(widget.selectedText())
            if c["value"] != widget.text():
                widget.setText(c["value"])
                if start >= 0:
                    widget.setSelection(start, size)
        else:
            widget.clear()
            for label, value in frame["options"]:
                widget.addItem(label, value)
            widget.setCurrentIndex(widget.findData(c["value"]))
            assert widget.currentData() == c["value"]
        widget.show()
    app.processEvents()
    assert not form.grab().isNull()
    counts.append(sum(widgets[k].receivers(s) for k, (s, _) in listeners.items()))
    assert counts[-1] == frame["listeners"]
    for action in (["focus", "inspect"] if index == 0 else ["inspect", "focus"]):
        if action not in frame:
            continue
        key, start, end = frame[action]
        widget = widgets[key]
        if action == "focus":
            if isinstance(widget, QLineEdit):
                widget.setFocus()
                widget.setSelection(start, end - start)
            else:
                QTest.keyClick(app.focusWidget(), Qt.Key_Tab)
                assert app.focusWidget() is widget
                QTest.keyClick(widget, Qt.Key_Backtab)
                assert isinstance(app.focusWidget(), QLineEdit)
                QTest.keyClick(app.focusWidget(), Qt.Key_Tab)
        assert app.focusWidget() is widget
        if isinstance(widget, QLineEdit):
            assert widget.selectionStart() == start and len(widget.selectedText()) == end - start
            assert widget.text() == ("180" if index == 0 else "190")
    if index == 4:
        assert isinstance(app.focusWidget(), QComboBox)
        assert app.focusWidget().currentData() == ""
assert counts == [3, 3, 3, 3, 3, 0] and not widgets
print("Rendered six frames with retained input selection, keyboard focus and listener counts", counts)
