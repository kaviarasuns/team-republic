# Scrapers identify generically and go easy on government portals

Importers send a generic User-Agent (`TeamRepublicPhotoImport/0.1`, `TeamRepublicAffidavitImport/0.1`) with no personal contact details. They stay a light load: two affidavit candidacies at a time with a pause after every request that reached ECI, and 250 ms between ECI listing pages. Responses are cached under `.cache/` (never committed), with one download index per election because two elections may publish files under the same name. No PDF or candidate data is sent anywhere except the requests to the portal itself.
