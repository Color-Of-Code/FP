grammar Sysml

entry Model:
    packages+=Package*;

Package:
    'package' name=Name '{'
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
    ('private' | 'public')? 'import' path=ImportPath ';';

ImportPath returns string:
    Name ('::' Name)* ('::' '*')?;

PortDef:
    'port' 'def' name=Name ('{' '}' | ';');

MetadataDef:
    'metadata' 'def' name=Name (
        '{' attributes+=MetadataAttribute* '}'
        | ';'
    );

MetadataAttribute:
    'attribute' name=Name ':' type=QualifiedName ';';

ViewDefinition:
    'view' 'def' name=Name ('specializes' superType=QualifiedName)? (
        '{' '}'
        | ';'
    );

RenderingDefinition:
    'rendering' 'def' name=Name ('specializes' superType=QualifiedName)? (
        '{' '}'
        | ';'
    );

RenderingUsage:
    'rendering' name=Name ':' type=QualifiedName ';';

ViewUsage:
    'view' id=Name ':' viewType=QualifiedName '{'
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
    'expose' target=QualifiedName ';';

RenderUsage:
    'render' rendering=QualifiedName ';';

MetadataUsage:
    '@' name=QualifiedName ('about' target=Name)? (
        '{' fields+=MetadataRedefinition* '}'
        | ';'
    );

MetadataRedefinition:
    (':>>' | 'redefines') key=Name '=' value=STRING ';';

PartDef:
    'part' 'def' name=Name (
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
    'part' id=Name (':' type=QualifiedName)? (
        '{' (ports+=InlinePort | metadata+=MetadataUsage)* '}'
        | ';'
    );

InlinePort:
    'port' direction=Direction? id=Name (':' type=QualifiedName)?
    ('{' metadata+=MetadataUsage* '}' | ';');

ConnectionUsage:
    'connection' (cid=Name)? 'connect' from=FeatureChain 'to' to=FeatureChain
    ('via' via=QualifiedName)?
    (':' label=StrOrIdent)? ';';

ActionDef:
    'action' 'def' name=Name (
        '{' members+=ActionBodyMember* '}'
        | ';'
    );

ActionBodyMember:
    PinDeclaration
    | ActionUsage
    | ItemUsage
    | AttributeUsage
    | DecisionNode
    | MergeNode
    | FlowUsage
    | SuccessionUsage
    | NoteUsage
    | MetadataUsage;

PinDeclaration:
    direction=Direction id=Name (':' type=QualifiedName)?
    ('{' metadata+=MetadataUsage* '}' | ';');

ActionUsage:
    'action' id=Name (':' type=QualifiedName)?
    ('{' metadata+=MetadataUsage* '}' | ';');

ItemUsage:
    'item' id=Name (':' type=QualifiedName)?
    ('{' metadata+=MetadataUsage* '}' | ';');

AttributeUsage:
    'attribute' id=Name ':' type=QualifiedName '=' value=IntegerLiteral
    ('{' metadata+=MetadataUsage* '}' | ';');

IntegerLiteral returns string:
    '-'? DECIMAL;

DecisionNode:
    'decide' id=Name (':' label=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';');

MergeNode:
    'merge' id=Name (':' label=StrOrIdent)?
    ('{' metadata+=MetadataUsage* '}' | ';');

FlowUsage:
    'flow' 'from' from=FeatureChain 'to' to=FeatureChain (':' label=StrOrIdent)? ';';

SuccessionUsage:
    'succession' from=FeatureChain 'then' to=FeatureChain ';';

NoteUsage:
    'note' id=Name ('on' target=FeatureChain)? ':' text=StrOrIdent ';';

Direction returns string:
    'in' | 'out' | 'inout';

StrOrIdent returns string:
    STRING | QualifiedName;

Name returns string:
    ID | UNRESTRICTED_NAME;

QualifiedName returns string:
    Name ('::' Name)*;

FeatureChain returns string:
    QualifiedName ('.' QualifiedName)*;

terminal DOC_COMMENT: /doc\s*\/\*[\s\S]*?\*\//;
// Reserve SysML and KerML expression keywords outside the grammar's literal tokens.
// Literal keywords must still match this pattern for Langium's longer-identifier lexing.
terminal ID: /(?!(?:abstract|accept|actor|after|alias|all|allocate|allocation|analysis|and|as|assert|assign|assume|at|bind|binding|by|calc|case|comment|concern|constant|constraint|crosses|default|defined|dependency|derived|do|doc|else|end|entry|enum|event|exhibit|exit|false|filter|first|for|fork|frame|hastype|if|implies|include|individual|interface|istype|join|language|library|locale|loop|message|meta|new|nonunique|not|null|objective|occurrence|of|or|ordered|parallel|perform|protected|ref|references|rep|require|requirement|return|satisfy|send|snapshot|stakeholder|standard|state|subject|subsets|terminate|timeslice|transition|true|until|use|variant|variation|verification|verify|viewpoint|when|while|xor)\b)[A-Za-z_]\w*/;
terminal UNRESTRICTED_NAME: /'(?:[^'\\]|\\[btnfr"'\\])*'/;
terminal DECIMAL: /[0-9]+/;
terminal STRING: /"(?:[^"\\]|\\.)*"/;

hidden terminal WS: /\s+/;
hidden terminal LINE_COMMENT: /\/\/[^\n\r]*/;
hidden terminal BLOCK_COMMENT: /\/\*[\s\S]*?\*\//;
