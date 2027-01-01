; Installs for the current user only, so Windows doesn't ask for an administrator.
; ISCC /DVersion=0.1.0 packaging\windows.iss
[Setup]
AppId={{8F0B5B0B-6C57-4C1E-9B7E-2D1C6B2E7A41}
AppName=Training Dashboard
AppVersion={#Version}
AppPublisher=Robin Juul
AppPublisherURL=https://github.com/RobinJuul/training-dashboard
VersionInfoVersion={#Version}
DefaultDirName={autopf}\Training Dashboard
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\Training Dashboard.exe
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
OutputDir=..\dist
OutputBaseFilename=Training-Dashboard-Windows

[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"

[Files]
Source: "..\dist\Training Dashboard\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\Training Dashboard"; Filename: "{app}\Training Dashboard.exe"
Name: "{autodesktop}\Training Dashboard"; Filename: "{app}\Training Dashboard.exe"

[Run]
Filename: "{app}\Training Dashboard.exe"; Description: "Open Training Dashboard"; Flags: nowait postinstall skipifsilent
