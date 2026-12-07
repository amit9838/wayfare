// The choices a request is made of, as they are named on screen.

export enum AuthType {
    None = 'No auth',
    Bearer = 'Bearer token',
}

export enum BodyType {
    None = 'None',
    Json = 'JSON',
    Raw = 'Raw',
    UrlEncoded = 'URL encoded',
    Multipart = 'Form-data',
    Binary = 'Binary',
}

export enum RawFormat {
    Text = 'Text',
    Xml = 'XML',
    Html = 'HTML',
    JavaScript = 'JavaScript',
}
