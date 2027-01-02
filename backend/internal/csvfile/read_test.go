package csvfile

import (
	"net/http/httptest"
	"strings"
	"testing"

	"golang.org/x/text/encoding/charmap"
)

func TestReadsWhatSpreadsheetsSave(t *testing.T) {
	latin, err := charmap.Windows1252.NewEncoder().String("Référence;Prix\r\nété;49,9 €\r\n")
	if err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"excel in french": latin,
		"utf-8 with mark": "\uFEFFRéférence;Prix\r\n\"été\";\"49,9 €\"\r\n",
		"commas":          "référence , PRIX\nété,\"49,9 €\"\n",
		"tabs":            "Référence\tPrix\nété\t49,9 €\n",
	} {
		table, err := Read([]byte(content), []string{"Référence", "Prix"})
		if err != nil || len(table.Rows) != 1 || table.Rows[0].Cell("Référence") != "été" || table.Rows[0].Cell("Prix") != "49,9 €" || len(table.Ignored) != 0 {
			t.Errorf("%s: %+v, %v", name, table, err)
		}
	}
}

func TestReadsBackItsOwnCells(t *testing.T) {
	values := []string{"0123456789012", "12-05", "-20 %", "=1+1", `a "b"; c`, "deux\nlignes", "", "-3"}
	row := make([]string, len(values))
	header := make([]string, len(values))
	for i, value := range values {
		row[i], header[i] = Code(value), strings.Repeat("c", i+1)
	}
	row[7] = Int(-3)
	answer := httptest.NewRecorder()
	if err := Send(answer, "x.csv", header, [][]string{row}); err != nil {
		t.Fatal(err)
	}
	table, err := Read(answer.Body.Bytes(), header)
	if err != nil {
		t.Fatal(err)
	}
	for i, value := range values {
		if got := table.Rows[0].Cell(header[i]); got != value {
			t.Errorf("%q came back as %q", value, got)
		}
	}
}

func TestRefusesWhatItCannotRead(t *testing.T) {
	for name, content := range map[string]string{
		"workbook": "PK\x03\x04...", "binary": "a;b\x00", "empty": "", "column twice": "Prix;prix\n1;2", "quote": "a;b\n\"x;y\n", "extra cells": "a;b\n1;2;3\n",
	} {
		if _, err := Read([]byte(content), []string{"a", "b"}); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	table, err := Read([]byte("a;Prx\n;\n1;;;\n"), []string{"a"})
	if err != nil || len(table.Rows) != 1 || table.Rows[0].Line != 3 || len(table.Ignored) != 1 {
		t.Errorf("%+v, %v", table, err)
	}
	if !Same("Éclat ✨\r\n💄", "Éclat ?\n??") || Same("Éclat", "Eclat") {
		t.Error("lost characters not told from a change")
	}
	if !Mangled("3,01234E+12") || Mangled("12E4") || Mangled("ABC") {
		t.Error("mangled codes not told apart")
	}
}
