grammar Sysml

entry Model:
    packages+=Package*;

Package:
    'package' name=QualifiedName '{'
        members+=PackageMember*
    '}';

PackageMember:
    ImportDeclaration
    | PortDef
    | PartDef
    | ActionDef
    | MetadataDef
    | ViewDefinition
    | RenderingDefinition
    | RenderingUsage
    | ViewUsage;

ImportDeclaration:
    ('private' | 'public')? 'import' path=ImportPath ';'?;

ImportPath returns string:
    Name ('::' (Name | '*'))?;

PortDef:
    'port' 'def' name=Name ';'?;

MetadataDef:
    'metadata' 'def' name=Name (
        '{' attributes+=MetadataAttribute* '}'
        | ';'
    );

MetadataAttribute:
    'attribute' name=Name ':' type=QualifiedName ';'?;

ViewDefinition:
    'view' 'def' name=Name ('specializes' superType=Name)? (
        '{' '}'
        | ';'
    );

RenderingDefinition:
    'rendering' 'def' name=Name ('specializes' superType=Name)? (
        '{' '}'
        | ';'
    );

RenderingUsage:
    'rendering' name=Name ':' type=QualifiedName ';';

ViewUsage:
    'view' id=Name ':' viewType=Name '{'
        members+=ViewMember*
    '}';

ViewMember:
    Documentation
    | Expose
    | RenderUsage
    | MetadataUsage;

Documentation:
    text=DOC_COMMENT;

Expose:
    'expose' target=QualifiedName ';'?;

RenderUsage:
    'render' rendering=QualifiedName ';'?;

MetadataUsage:
    '@' name=QualifiedName ('about' target=Name)? (
        '{' fields+=MetadataRedefinition* '}'
        | ';'
    );

MetadataRedefinition:
    (':>>' | 'redefines') key=Name '=' value=STRING ';';

PartDef:
    'part' 'def' name=QualifiedName (
        '{' members+=PartDefMember* '}'
        | ';'
    );

PartDefMember:
    PartUsage
    | InlinePort
    | ConnectionUsage
    | NoteUsage
    | MetadataUsage;

PartUsage:
    'part' id=Name (':' type=StrOrIdent)? (
        '{' (ports+=InlinePort | metadata+=MetadataUsage)* '}'
        | ';'
    )?;

InlinePort:
    'port' direction=Direction? id=Name (':' type=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';')?;

ConnectionUsage:
    'connection' (cid=ID)? 'connect' from=Path 'to' to=Path
    ('via' via=QualifiedName)?
    (':' label=StrOrIdent)? ';'?;

ActionDef:
    'action' 'def' name=QualifiedName (
        '{' members+=ActionBodyMember* '}'
        | ';'
    );

ActionBodyMember:
    PinDeclaration
    | ActionUsage
    | ItemUsage
    | DecisionNode
    | MergeNode
    | FlowUsage
    | SuccessionUsage
    | NoteUsage
    | MetadataUsage;

PinDeclaration:
    direction=Direction id=Name (':' type=StrOrIdent)? ';'?;

ActionUsage:
    'action' id=Name (':' type=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';')?;

ItemUsage:
    'item' id=Name (':' type=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';')?;

DecisionNode:
    'decide' id=Name (':' label=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';')?;

MergeNode:
    'merge' id=Name (':' label=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';')?;

FlowUsage:
    'flow' 'from' from=Path 'to' to=Path (':' label=StrOrIdent)? ';'?;

SuccessionUsage:
    'succession' from=Path 'then' to=Path ';'?;

NoteUsage:
    'note' id=Name ('on' target=Path)? ':' text=StrOrIdent ';'?;

Direction returns string:
    'in' | 'out' | 'inout';

StrOrIdent returns string:
    STRING | QualifiedName;

Name returns string:
    ID | 'type' | 'name' | 'title' | 'direction' | 'layout' | 'render'
    | 'merge' | 'decide' | 'note' | 'on' | 'about' | 'attribute' | 'role' | 'tooltip'
    | 'target' | 'label' | 'members' | 'kind' | 'frameName' | 'renderTarget';

QualifiedName returns string:
    Name (
        '.' Name
        | '::' Name
        | '<' Name '>'?
    )*;

Path returns string:
    Name ('.' Name)*;

terminal DOC_COMMENT: /doc\s*\/\*[\s\S]*?\*\//;
terminal ID: /[A-Za-z_][\w]*/;
terminal STRING: /"(?:[^"\\]|\\.)*"/;

hidden terminal WS: /\s+/;
hidden terminal LINE_COMMENT: /\/\/[^\n\r]*/;
hidden terminal BLOCK_COMMENT: /\/\*[\s\S]*?\*\//;
