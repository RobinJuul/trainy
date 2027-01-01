; Installs for the current user only, so Windows doesn't ask for an administrator.
; ISCC /DVersion=0.2.0-rc.1 /DNumbers=0.2.0 packaging\windows.iss
[Setup]
AppId={{8F0B5B0B-6C57-4C1E-9B7E-2D1C6B2E7A41}
AppName=Trainy
AppVersion={#Version}
AppPublisher=Robin Juul
AppPublisherURL=https://github.com/RobinJuul/trainy
VersionInfoVersion={#Numbers}
DefaultDirName={autopf}\Trainy
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\Trainy.exe
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
CloseApplications=yes
OutputDir=..\dist
OutputBaseFilename=Trainy-Windows

[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"

[Files]
Source: "..\dist\Trainy\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\Trainy"; Filename: "{app}\Trainy.exe"
Name: "{autodesktop}\Trainy"; Filename: "{app}\Trainy.exe"

[Run]
Filename: "{app}\Trainy.exe"; Description: "Open Trainy"; Flags: nowait postinstall skipifsilent
