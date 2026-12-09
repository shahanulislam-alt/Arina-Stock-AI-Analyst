import unittest
from datetime import date
from import_dse_history import parse_row, merge_history

class HistoryImportTest(unittest.TestCase):
    def setUp(self):
        self.start = date(2026,12,6)
        self.end = date(2026,12,10)
        self.row = dict(symbol="GP",date="2026-12-09",open=100,high=105,low=99,close=103,volume=1000,value=.103)

    def test_valid_row(self):
        self.assertEqual(parse_row(self.row,self.start,self.end)[1],["2026-12-09",100,105,99,103,1000,.103])

    def test_no_fabricated_ohlc(self):
        for patch in ({"open":None},{"close":None,"ltp":103},{"low":104},{"high":101},{"volume":-1},{"volume":1.5},{"volume":"inf"},{"date":"2026-12-11"},{"date":"2026-02-30"}):
            self.assertIsNone(parse_row({**self.row,**patch},self.start,self.end))

    def test_merge_keeps_older_and_missing_symbols(self):
        old={"GP":[["2026-12-08",100,105,99,103,1000,.103]],"ROBI":[["2026-12-08",30,32,29,31,1000,.031]]}
        code,row=parse_row(self.row,self.start,self.end)
        result=merge_history(old,{code:{row[0]:row}})
        self.assertEqual(len(result["GP"]),2)
        self.assertEqual(result["ROBI"],old["ROBI"])

if __name__=="__main__":
    unittest.main()
