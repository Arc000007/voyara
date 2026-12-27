// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "./VisitPassport.sol";

// Local-only, non-transferable tokens. Ownership alone grants no access.
contract ZonePass is ERC721 {
    struct Grant {
        bytes32 visit;
        uint32 zone;
        uint64 expires;
        uint32 revision;
        bool revoked;
    }

    VisitPassport public immutable passports;
    address public immutable issuer;
    mapping(uint256 => Grant) public grants;
    event Granted(uint256 indexed token, uint32 zone, uint64 expires);
    event MetadataUpdate(uint256 token);
    event Revoked(uint256 indexed token);
    error NonTransferable();

    constructor(VisitPassport registry) ERC721("Voyara Zone Pass", "VZP") {
        require(registry.issuer() == msg.sender);
        passports = registry;
        issuer = msg.sender;
    }

    function issue(uint256 token, bytes32 visit, uint32 zone, uint64 expires) external {
        require(msg.sender == issuer && token != 0 && zone != 0);
        (address holder,, uint64 end,) = passports.visits(visit);
        require(passports.active(visit, holder) && expires > block.timestamp && expires <= end);
        require(_ownerOf(token) == address(0));
        grants[token] = Grant(visit, zone, expires, 1, false);
        _safeMint(holder, token);
        emit Granted(token, zone, expires);
    }

    function remaining(uint256 token, address holder, uint32 zone) public view returns (uint256) {
        Grant storage g = grants[token];
        if (holder == address(0) || _ownerOf(token) != holder || g.zone != zone ||
            g.revoked || block.timestamp >= g.expires || !passports.active(g.visit, holder)) return 0;
        return g.expires - block.timestamp;
    }

    function revise(uint256 token, uint32 revision) external {
        Grant storage g = grants[token];
        require(msg.sender == issuer && revision > g.revision);
        require(remaining(token, ownerOf(token), g.zone) > 0);
        g.revision = revision;
        emit MetadataUpdate(token);
    }

    function revoke(uint256 token) external {
        address holder = ownerOf(token);
        require((msg.sender == issuer || msg.sender == holder) && !grants[token].revoked);
        grants[token].revoked = true;
        emit Revoked(token);
    }

    function tokenURI(uint256 token) public view override returns (string memory) {
        _requireOwned(token);
        Grant storage g = grants[token];
        bytes memory metadata = abi.encodePacked(
            '{"name":"Voyara Zone Pass","zone":', Strings.toString(g.zone),
            ',"expires":', Strings.toString(g.expires),
            ',"revision":', Strings.toString(g.revision), '}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(metadata));
    }

    function _update(address to, uint256 token, address auth) internal override returns (address) {
        if (_ownerOf(token) != address(0)) revert NonTransferable();
        return super._update(to, token, auth);
    }

    function approve(address, uint256) public pure override { revert NonTransferable(); }
    function setApprovalForAll(address, bool) public pure override { revert NonTransferable(); }
}
