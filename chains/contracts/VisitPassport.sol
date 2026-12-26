// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// Local demonstration only. The issuer binds an opaque random reference to
// a private visit record. Never derive it from personal or itinerary data.
contract VisitPassport {
    address public immutable issuer = msg.sender;
    struct Visit {
        address holder;
        uint64 validFrom;
        uint64 expires;
        bool revoked;
    }
    mapping(bytes32 => Visit) public visits;
    event Issued(bytes32 indexed ref, address indexed holder, uint64 validFrom, uint64 expires);
    event Revoked(bytes32 indexed ref);

    modifier onlyIssuer() {
        require(msg.sender == issuer);
        _;
    }

    function issue(bytes32 ref, address holder, uint64 validFrom, uint64 expires) public onlyIssuer {
        require(ref != 0 && visits[ref].holder == address(0));
        require(holder != address(0) && holder != issuer);
        require(validFrom < expires && expires > block.timestamp);
        visits[ref] = Visit(holder, validFrom, expires, false);
        emit Issued(ref, holder, validFrom, expires);
    }

    function active(bytes32 ref, address holder) external view returns (bool) {
        Visit storage visit = visits[ref];
        return holder != address(0) && holder == visit.holder && !visit.revoked
            && block.timestamp >= visit.validFrom && block.timestamp < visit.expires;
    }

    function revoke(bytes32 ref) public {
        Visit storage visit = visits[ref];
        require(visit.holder != address(0) && !visit.revoked);
        require(msg.sender == issuer || msg.sender == visit.holder);
        visit.revoked = true;
        emit Revoked(ref);
    }

    // Replacing a visit invalidates all previous presentations atomically.
    function renew(bytes32 ref, bytes32 replacement, uint64 expires) external onlyIssuer {
        Visit storage visit = visits[ref];
        require(expires > visit.expires);
        revoke(ref);
        issue(replacement, visit.holder, visit.validFrom, expires);
    }
}
