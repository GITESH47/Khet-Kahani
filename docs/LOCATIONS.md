# Locations

The bilingual district master contains the 55 Madhya Pradesh districts listed by the Madhya Pradesh CM Helpline. English labels are canonical keys and use familiar transliterations. The app uses district selectors and stores that key in the database. The database restricts new listing districts to keys in the master. The foreign keys are added without validating older records so pre-existing rows can be reviewed and renamed safely before validating the constraints.

Users enter tehsils and localities manually. Shop coordinates are optional. Directions use the address when coordinates are absent, and the embedded map loads only on request. The website does not geocode addresses in the background.

[Government of Madhya Pradesh district list](https://www.cmhelpline.mp.gov.in/District_psm_lists.aspx)


The shop directory asks for browser location when a visitor selects **Find nearby shops**. It rounds the coordinates to two decimal places before adding them to the current search URL. The server returns approximate distances to shops with published coordinates. Visitors can use the district and locality filters if access is unavailable.
