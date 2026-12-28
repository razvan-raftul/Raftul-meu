#define Ver GetEnv("VER")

[Setup]
AppId={{5C1D7E42-93AB-4F08-B6D1-7E2C9A40F3B8}
AppName=Ecran Kronos
AppVersion={#Ver}
AppPublisher=Razvan
DefaultDirName={localappdata}\Programs\Ecran Kronos
DefaultGroupName=Ecran Kronos
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=out
OutputBaseFilename=EcranKronos-Setup
Compression=lzma2
SolidCompression=yes
CloseApplications=force
UninstallDisplayName=Ecran Kronos

[Files]
Source: "dist\EcranKronos\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"

[Icons]
Name: "{autodesktop}\Ecran Kronos"; Filename: "{app}\EcranKronos.exe"
Name: "{autoprograms}\Ecran Kronos"; Filename: "{app}\EcranKronos.exe"

[Run]
Filename: "{app}\EcranKronos.exe"; Description: "Pornește Ecran Kronos"; Flags: nowait postinstall skipifsilent
Filename: "{app}\EcranKronos.exe"; Parameters: "--actualizat"; Flags: nowait; Check: EAutoUpdate

[Code]
function EAutoUpdate: Boolean;
begin
  Result := Pos('/AUTOUPDATE', Uppercase(GetCmdTail)) > 0;
end;
