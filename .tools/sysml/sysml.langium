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
    | ItemDef
    | PartDef
    | ActionDef
    | MetadataDef
    | ViewDefinition
    | RenderingDefinition
    | RenderingUsage
    | ViewUsage;

ImportDeclaration:
    visibility=('private' | 'public') 'import' path=ImportPath ';';

ImportPath returns string:
    Name ('::' Name)* ('::' '*')?;

PortDef:
    'port' 'def' name=Name ('{' '}' | ';');

ItemDef:
    'item' 'def' name=Name ('{' '}' | ';');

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
    | CommentUsage
    | MetadataUsage;

PartUsage:
    'part' id=Name (':' type=QualifiedName)? (
        '{' (ports+=InlinePort | metadata+=MetadataUsage)* '}'
        | ';'
    );

InlinePort:
    'port' id=Name '{' (features+=PinDeclaration | metadata+=MetadataUsage)* '}';

ConnectionUsage:
    'connection' id=Name? 'connect' from=FeatureChain 'to' to=FeatureChain
    ('{' metadata+=MetadataUsage* '}' | ';');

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
    | CommentUsage
    | MetadataUsage;

PinDeclaration:
    direction=Direction id=Name (':' type=QualifiedName)? ('=' value=FeatureChain)?
    ('{' metadata+=MetadataUsage* '}' | ';');

ActionUsage:
    'action' id=Name (':' type=QualifiedName)?
    ('{' metadata+=MetadataUsage* '}' | ';');

ItemUsage:
    'item' id=Name (':' type=QualifiedName)?
    ('{' (features+=PinDeclaration | metadata+=MetadataUsage)* '}' | ';');

AttributeUsage:
    'attribute' id=Name ':' type=QualifiedName '=' value=IntegerLiteral
    ('{' (features+=PinDeclaration | metadata+=MetadataUsage)* '}' | ';');

IntegerLiteral returns string:
    '-'? DECIMAL;

DecisionNode:
    'decide' id=Name
    ('{' (features+=PinDeclaration | metadata+=MetadataUsage)* '}' | ';');

MergeNode:
    'merge' id=Name
    ('{' (features+=PinDeclaration | metadata+=MetadataUsage)* '}' | ';');

FlowUsage:
    'flow' id=Name? 'from' from=FeatureChain 'to' to=FeatureChain
    ('{' metadata+=MetadataUsage* '}' | ';');

SuccessionUsage:
    'first' from=Name ('if' guard=Guard)? 'then' to=Name
    ('{' metadata+=MetadataUsage* '}' | ';');

Guard:
    negated?='not'? condition=FeatureChain;

CommentUsage:
    'comment' id=Name ('about' target=Name)?;

Direction returns string:
    'in' | 'out' | 'inout';

Name returns string:
    ID | UNRESTRICTED_NAME;

QualifiedName returns string:
    Name ('::' Name)*;

FeatureChain returns string:
    QualifiedName ('.' QualifiedName)*;

terminal DOC_COMMENT: /doc\s*\/\*[\s\S]*?\*\//;
// Reserve SysML and KerML expression keywords outside the grammar's literal tokens.
// Literal keywords must still match this pattern for Langium's longer-identifier lexing.
terminal ID: /(?!(?:abstract|accept|actor|after|alias|all|allocate|allocation|analysis|and|as|assert|assign|assume|at|bind|binding|by|calc|case|concern|constant|constraint|crosses|default|defined|dependency|derived|do|doc|else|end|entry|enum|event|exhibit|exit|false|filter|for|fork|frame|hastype|implies|include|individual|interface|istype|join|language|library|locale|loop|message|meta|new|nonunique|null|objective|occurrence|of|or|ordered|parallel|perform|protected|ref|references|rep|require|requirement|return|satisfy|send|snapshot|stakeholder|standard|state|subject|subsets|succession|terminate|timeslice|transition|true|until|use|variant|variation|verification|verify|via|viewpoint|when|while|xor)\b)[A-Za-z_]\w*/;
terminal UNRESTRICTED_NAME: /'(?:[^'\\]|\\[btnfr"'\\])*'/;
terminal DECIMAL: /[0-9]+/;
terminal STRING: /"(?:[^"\\]|\\.)*"/;

hidden terminal WS: /\s+/;
hidden terminal LINE_COMMENT: /\/\/[^\n\r]*/;
hidden terminal BLOCK_COMMENT: /\/\*[\s\S]*?\*\//;
