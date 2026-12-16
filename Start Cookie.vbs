' Double-click to start him (no console window). Save lives in .\save\cookie-save.json
Set sh = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
dir = fs.GetParentFolderName(WScript.ScriptFullName)
exe = dir & "\node_modules\electron\dist\electron.exe"
If Not fs.FileExists(exe) Then
  MsgBox "Cookie isn't installed yet." & vbCrLf & vbCrLf & _
    "Open a terminal in this folder and run:  npm install" & vbCrLf & _
    "Then double-click Start Cookie again.", _
    vbInformation, "Cookie"
  WScript.Quit
End If
sh.CurrentDirectory = dir
sh.Run """" & exe & """ """ & dir & """", 0, False
